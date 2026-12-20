import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "../../node_modules/.prisma/evaluation-client/index.js";
import prisma from "../config/database.js";
import { uploadScanImage } from "../config/objectStorage.js";
import { getEvaluationQueue } from "../config/queue.js";
import type {
    AnswerKeyInput,
    AnswerSheetMetadataInput,
    ScanBatchInput
} from "../validators/evaluation.validator.js";
import { scoreAnswers, type CandidateResponses } from "./scoring.js";
import { processEvaluationIdempotently } from "./evaluationIdempotency.js";

const isUniqueConstraintError = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002";

const normalizedKeyQuestions = (questions: AnswerKeyInput["questions"]) =>
    questions
        .map((question) => ({
            questionNumber: question.questionNumber.trim(),
            acceptedAnswers: [...new Set(question.acceptedAnswers.map((answer) =>
                answer.trim().toLocaleUpperCase("en-US")
            ))].sort(),
            isDropped: question.isDropped
        }))
        .sort((left, right) =>
            left.questionNumber.localeCompare(right.questionNumber)
        );

const keySignature = (questions: AnswerKeyInput["questions"]) =>
    JSON.stringify(normalizedKeyQuestions(questions));

const answerKeyMatches = (
    existing: {
        examId: string;
        version: number;
        questions: Array<{
            questionNumber: string;
            acceptedAnswers: string[];
            isDropped: boolean;
        }>;
    },
    input: AnswerKeyInput
) =>
    existing.examId === input.examId &&
    existing.version === input.version &&
    keySignature(existing.questions) === keySignature(input.questions);

export const registerAnswerKey = async (input: AnswerKeyInput) => {
    const existing = await prisma.answerKey.findUnique({
        where: {
            examId_version: { examId: input.examId, version: input.version }
        },
        include: { questions: true }
    });
    if (existing) {
        if (!answerKeyMatches(existing, input)) {
            throw new Error("ANSWER_KEY_VERSION_CONFLICT");
        }
        return { answerKey: existing, duplicate: true };
    }

    try {
        const answerKey = await prisma.answerKey.create({
            data: {
                examId: input.examId,
                version: input.version,
                questions: {
                    create: normalizedKeyQuestions(input.questions).map((question) => ({
                        questionNumber: question.questionNumber,
                        acceptedAnswers: question.acceptedAnswers,
                        isDropped: question.isDropped
                    }))
                }
            },
            include: { questions: true }
        });
        return { answerKey, duplicate: false };
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const concurrent = await prisma.answerKey.findUnique({
            where: {
                examId_version: { examId: input.examId, version: input.version }
            },
            include: { questions: true }
        });
        if (!concurrent) throw error;
        if (!answerKeyMatches(concurrent, input)) {
            throw new Error("ANSWER_KEY_VERSION_CONFLICT");
        }
        return { answerKey: concurrent, duplicate: true };
    }
};

const batchMatches = (
    existing: {
        examId: string;
        shiftId: string | null;
        externalBatchId: string;
        idempotencyKey: string;
        answerKey: { version: number };
        expectedSheetCount: number;
    },
    input: ScanBatchInput
) =>
    existing.examId === input.examId &&
    existing.shiftId === input.shiftId &&
    existing.externalBatchId === input.externalBatchId &&
    existing.idempotencyKey === input.idempotencyKey &&
    existing.answerKey.version === input.answerKeyVersion &&
    existing.expectedSheetCount === input.expectedSheetCount;

export const registerScanBatch = async (input: ScanBatchInput) => {
    const answerKey = await prisma.answerKey.findUnique({
        where: {
            examId_version: {
                examId: input.examId,
                version: input.answerKeyVersion
            }
        }
    });
    if (!answerKey) throw new Error("ANSWER_KEY_NOT_FOUND");

    const existing = await prisma.scanBatch.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { answerKey: true }
    });
    if (existing) {
        if (!batchMatches(existing, input)) {
            throw new Error("SCAN_BATCH_IDEMPOTENCY_CONFLICT");
        }
        return { batch: existing, duplicate: true };
    }

    try {
        const batch = await prisma.scanBatch.create({
            data: {
                examId: input.examId,
                shiftId: input.shiftId,
                externalBatchId: input.externalBatchId,
                idempotencyKey: input.idempotencyKey,
                answerKeyId: answerKey.id,
                expectedSheetCount: input.expectedSheetCount
            },
            include: { answerKey: true }
        });
        return { batch, duplicate: false };
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const concurrent = await prisma.scanBatch.findFirst({
            where: {
                OR: [
                    { idempotencyKey: input.idempotencyKey },
                    {
                        examId: input.examId,
                        externalBatchId: input.externalBatchId
                    }
                ]
            },
            include: { answerKey: true }
        });
        if (!concurrent) throw error;
        if (!batchMatches(concurrent, input)) {
            throw new Error("SCAN_BATCH_IDEMPOTENCY_CONFLICT");
        }
        return { batch: concurrent, duplicate: true };
    }
};

const validateImage = (contentType: string, image: Buffer) => {
    const isJpeg = contentType === "image/jpeg" &&
        image.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    const isPng = contentType === "image/png" &&
        image.subarray(0, 8).equals(Buffer.from([
            0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
        ]));
    if (!isJpeg && !isPng) throw new Error("INVALID_SCAN_IMAGE");
    return contentType;
};

const enqueueSheet = async (answerSheetId: string) => {
    try {
        await getEvaluationQueue().add(
            "score-answer-sheet",
            { answerSheetId },
            { jobId: `sheet-${answerSheetId}` }
        );
        await prisma.answerSheet.updateMany({
            where: {
                id: answerSheetId,
                status: "PENDING",
                enqueuedAt: null
            },
            data: { enqueuedAt: new Date() }
        });
    } catch (error) {
        throw new Error("EVALUATION_QUEUE_UNAVAILABLE", { cause: error });
    }
};

const stableJson = (value: unknown): string => {
    if (Array.isArray(value)) {
        return `[${value.map(stableJson).join(",")}]`;
    }
    if (typeof value === "object" && value !== null) {
        return `{${Object.entries(value)
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`)
            .join(",")}}`;
    }
    return JSON.stringify(value) ?? "null";
};

const sameResponses = (
    left: Prisma.JsonValue,
    right: AnswerSheetMetadataInput["responses"]
) => stableJson(left) === stableJson(right);

const sameDateOfBirth = (stored: Date | null, incoming: string) =>
    stored !== null &&
    stored.toISOString().slice(0, 10) ===
        new Date(incoming).toISOString().slice(0, 10);

export const ingestAnswerSheet = async (
    batchId: string,
    metadata: AnswerSheetMetadataInput,
    contentType: string,
    image: Buffer
) => {
    const imageMimeType = validateImage(contentType, image);
    const imageSha256 = createHash("sha256").update(image).digest("hex");
    const idempotencyKey = `${batchId}:${metadata.externalSheetId}`;
    const prior = await prisma.answerSheet.findUnique({
        where: { idempotencyKey }
    });
    if (prior) {
        if (
            prior.imageSha256 !== imageSha256 ||
            prior.candidateId !== metadata.candidateId ||
            prior.applicationId !== metadata.applicationId ||
            !sameDateOfBirth(prior.dateOfBirth, metadata.dateOfBirth) ||
            !sameResponses(prior.responses, metadata.responses)
        ) {
            throw new Error("ANSWER_SHEET_IDEMPOTENCY_CONFLICT");
        }
        if (prior.status === "PENDING" || prior.status === "PROCESSING") {
            await enqueueSheet(prior.id);
        }
        return { answerSheet: prior, duplicate: true };
    }

    const batch = await prisma.scanBatch.findUnique({ where: { id: batchId } });
    if (!batch) throw new Error("SCAN_BATCH_NOT_FOUND");
    const extension = imageMimeType === "image/jpeg" ? "jpg" : "png";
    const externalSheetHash = createHash("sha256")
        .update(metadata.externalSheetId)
        .digest("hex");
    const imageObjectKey =
        `evaluation-scans/${batch.id}/${externalSheetHash}/${imageSha256}.${extension}`;
    await uploadScanImage(imageObjectKey, image, imageMimeType);

    let ingestResult: {
        answerSheet: Awaited<ReturnType<typeof prisma.answerSheet.create>>;
        duplicate: boolean;
    };
    try {
        ingestResult = await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`
                SELECT id
                FROM scan_batches
                WHERE id = ${batchId}
                FOR UPDATE
            `;
            const currentBatch = await tx.scanBatch.findUnique({
                where: { id: batchId }
            });
            if (!currentBatch) throw new Error("SCAN_BATCH_NOT_FOUND");
            if (currentBatch.status === "COMPLETED" || currentBatch.status === "FAILED") {
                throw new Error("SCAN_BATCH_CLOSED");
            }

            const existing = await tx.answerSheet.findUnique({
                where: { idempotencyKey }
            });
            if (existing) {
                if (
                    existing.imageSha256 !== imageSha256 ||
                    existing.candidateId !== metadata.candidateId ||
                    existing.applicationId !== metadata.applicationId ||
                    !sameDateOfBirth(existing.dateOfBirth, metadata.dateOfBirth) ||
                    !sameResponses(existing.responses, metadata.responses)
                ) {
                    throw new Error("ANSWER_SHEET_IDEMPOTENCY_CONFLICT");
                }
                return { answerSheet: existing, duplicate: true };
            }

            const sheetCount = await tx.answerSheet.count({ where: { batchId } });
            if (sheetCount >= currentBatch.expectedSheetCount) {
                throw new Error("SCAN_BATCH_SHEET_COUNT_EXCEEDED");
            }

            const created = await tx.answerSheet.create({
                data: {
                    batchId,
                    externalSheetId: metadata.externalSheetId,
                    idempotencyKey,
                    candidateId: metadata.candidateId,
                    applicationId: metadata.applicationId,
                    dateOfBirth: new Date(metadata.dateOfBirth),
                    imageObjectKey,
                    imageSha256,
                    imageMimeType,
                    responses: metadata.responses
                }
            });
            if (sheetCount + 1 === currentBatch.expectedSheetCount) {
                await tx.scanBatch.update({
                    where: { id: batchId },
                    data: { status: "PROCESSING" }
                });
            }
            return { answerSheet: created, duplicate: false };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const concurrent = await prisma.answerSheet.findUnique({
            where: { idempotencyKey }
        });
        if (
            !concurrent ||
            concurrent.imageSha256 !== imageSha256 ||
            concurrent.candidateId !== metadata.candidateId ||
            concurrent.applicationId !== metadata.applicationId ||
            !sameDateOfBirth(concurrent.dateOfBirth, metadata.dateOfBirth) ||
            !sameResponses(concurrent.responses, metadata.responses)
        ) {
            throw error;
        }
        ingestResult = { answerSheet: concurrent, duplicate: true };
    }

    if (
        ingestResult.answerSheet.status === "PENDING" ||
        ingestResult.answerSheet.status === "PROCESSING"
    ) {
        await enqueueSheet(ingestResult.answerSheet.id);
    }
    return ingestResult;
};

let recoveryTimer: NodeJS.Timeout | undefined;
let isRecovering = false;

const enqueueUnscheduledSheets = async () => {
    if (isRecovering) return;
    isRecovering = true;
    try {
        const pending = await prisma.answerSheet.findMany({
            where: { status: "PENDING", enqueuedAt: null },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            take: 50,
            select: { id: true }
        });
        for (const sheet of pending) {
            try {
                await enqueueSheet(sheet.id);
            } catch (error) {
                console.error(`Could not enqueue answer sheet ${sheet.id}:`, error);
                break;
            }
        }
    } catch (error) {
        console.error("Pending answer sheet recovery failed:", error);
    } finally {
        isRecovering = false;
    }
};

export const startAnswerSheetQueueRecovery = () => {
    if (recoveryTimer) return;
    void enqueueUnscheduledSheets();
    recoveryTimer = setInterval(() => void enqueueUnscheduledSheets(), 2000);
};

export const stopAnswerSheetQueueRecovery = () => {
    if (recoveryTimer) clearInterval(recoveryTimer);
    recoveryTimer = undefined;
};

const parseResponses = (value: Prisma.JsonValue): CandidateResponses => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("INVALID_STORED_RESPONSES");
    }
    const responses: Record<string, string | null> = {};
    for (const [questionNumber, answer] of Object.entries(value)) {
        if (answer !== null && typeof answer !== "string") {
            throw new Error(`INVALID_STORED_RESPONSE:${questionNumber}`);
        }
        responses[questionNumber] = answer;
    }
    return responses;
};

export const processAnswerSheet = async (answerSheetId: string) => {
    const findExisting = () => prisma.evaluationResult.findUnique({
        where: { answerSheetId }
    });
    const processed = await processEvaluationIdempotently(
        findExisting,
        () => prisma.$transaction(async (tx) => {
            const existing = await tx.evaluationResult.findUnique({
                where: { answerSheetId }
            });
            if (existing) return existing;

            const answerSheet = await tx.answerSheet.findUnique({
                where: { id: answerSheetId },
                include: {
                    batch: {
                        include: {
                            answerKey: { include: { questions: true } }
                        }
                    }
                }
            });
            if (!answerSheet) throw new Error("ANSWER_SHEET_NOT_FOUND");
            if (answerSheet.batch.status === "FAILED") {
                throw new Error("SCAN_BATCH_FAILED");
            }

            const score = scoreAnswers(
                answerSheet.batch.answerKey.questions,
                parseResponses(answerSheet.responses)
            );
            const answerBreakdown: Prisma.InputJsonValue[] =
                score.answerBreakdown.map((item) => ({
                    questionNumber: item.questionNumber,
                    selectedAnswer: item.selectedAnswer,
                    outcome: item.outcome,
                    marks: item.marks
                }));
            await tx.answerSheet.update({
                where: { id: answerSheetId },
                data: { status: "PROCESSING", failureReason: null }
            });
            const result = await tx.evaluationResult.create({
                data: {
                    answerSheetId,
                    scanBatchId: answerSheet.batchId,
                    candidateId: answerSheet.candidateId,
                    applicationId: answerSheet.applicationId,
                    answerKeyVersion: answerSheet.batch.answerKey.version,
                    rawMarks: score.rawMarks,
                    wrongAnswerCount: score.wrongAnswerCount,
                    correctAnswerCount: score.correctAnswerCount,
                    blankAnswerCount: score.blankAnswerCount,
                    droppedQuestionCount: score.droppedQuestionCount,
                    answerBreakdown,
                    eventId: randomUUID()
                }
            });

            const event = {
                eventId: result.eventId,
                eventType: "evaluation.completed",
                occurredAt: result.evaluatedAt.toISOString(),
                data: {
                    evaluationId: result.id,
                    scanBatchId: result.scanBatchId,
                    answerSheetId: result.answerSheetId,
                    candidateId: result.candidateId,
                    applicationId: result.applicationId,
                    examId: answerSheet.batch.examId,
                    shiftId: answerSheet.batch.shiftId,
                    dateOfBirth: answerSheet.dateOfBirth?.toISOString() ?? null,
                    rawMarks: result.rawMarks,
                    wrongAnswerCount: result.wrongAnswerCount,
                    answerKeyVersion: result.answerKeyVersion
                }
            };
            await tx.evaluationOutboxEvent.create({
                data: {
                    eventId: result.eventId,
                    eventType: "evaluation.completed",
                    payload: event
                }
            });
            await tx.answerSheet.update({
                where: { id: answerSheetId },
                data: { status: "COMPLETED", failureReason: null }
            });

            const completedCount = await tx.answerSheet.count({
                where: { batchId: answerSheet.batchId, status: "COMPLETED" }
            });
            await tx.scanBatch.update({
                where: { id: answerSheet.batchId },
                data: {
                    status: completedCount === answerSheet.batch.expectedSheetCount
                        ? "COMPLETED"
                        : "PROCESSING"
                }
            });

            return result;
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
        isUniqueConstraintError
    );

    return processed.result;
};

export const markAnswerSheetFailed = async (
    answerSheetId: string,
    failureReason: string
) => prisma.$transaction(async (tx) => {
    const existingResult = await tx.evaluationResult.findUnique({
        where: { answerSheetId }
    });
    if (existingResult) return false;

    const sheet = await tx.answerSheet.findUnique({
        where: { id: answerSheetId }
    });
    if (!sheet) return false;

    await tx.answerSheet.update({
        where: { id: answerSheetId },
        data: { status: "FAILED", failureReason: failureReason.slice(0, 1000) }
    });
    await tx.scanBatch.update({
        where: { id: sheet.batchId },
        data: { status: "FAILED" }
    });
    return true;
});

export const getPendingOutboxEvents = () =>
    prisma.evaluationOutboxEvent.findMany({
        where: { publishedAt: null },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: 50
    });

export const markOutboxEventPublished = (id: string) =>
    prisma.evaluationOutboxEvent.update({
        where: { id },
        data: {
            publishedAt: new Date(),
            attempts: { increment: 1 },
            lastError: null
        }
    });

export const recordOutboxPublishFailure = (id: string, error: unknown) =>
    prisma.evaluationOutboxEvent.update({
        where: { id },
        data: {
            attempts: { increment: 1 },
            lastError: (error instanceof Error ? error.message : String(error)).slice(0, 1000)
        }
    });

export const getEvaluationResult = (answerSheetId: string) =>
    prisma.evaluationResult.findUnique({
        where: { answerSheetId }
    });
