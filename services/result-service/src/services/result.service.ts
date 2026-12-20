import { randomUUID } from "node:crypto";
import { Prisma } from "../../node_modules/.prisma/result-client/index.js";
import prisma from "../config/database.js";
import type { EvaluationCompletedEvent } from "../contracts/evaluationCompleted.js";
import type { NormalisationInput } from "../validators/result.validator.js";
import {
    calculateNormalisedMarks,
    isPublicationVisible,
    normalisationValuesMatch,
    rankCandidates
} from "./resultLogic.js";
import {
    getEvaluationDisposition,
    getRevisionDisposition
} from "./resultIdempotency.js";

const isUniqueConstraintError = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002";

const eventIdentity = (event: EvaluationCompletedEvent) => ({
    evaluationId: event.data.evaluationId,
    examId: event.data.examId,
    shiftId: event.data.shiftId,
    applicationId: event.data.applicationId,
    candidateId: event.data.candidateId,
    dateOfBirth: event.data.dateOfBirth,
    rawMarks: event.data.rawMarks,
    wrongAnswerCount: event.data.wrongAnswerCount,
    answerKeyVersion: event.data.answerKeyVersion,
    occurredAt: event.occurredAt
});

const storedIdentity = (input: {
    evaluationId: string;
    examId: string;
    shiftId: string;
    applicationId: string;
    candidateId: string;
    dateOfBirth: Date;
    rawMarks: number;
    wrongAnswerCount: number;
    answerKeyVersion: number;
    evaluatedAt: Date;
}) => ({
    ...input,
    dateOfBirth: input.dateOfBirth.toISOString(),
    occurredAt: input.evaluatedAt.toISOString()
});

const normalisationMatches = (
    existing: {
        examId: string;
        version: number;
        publicationAt: Date;
        overallMean: number;
        overallStandardDeviation: number;
        expectedResultCount: number;
        shifts: Array<{
            shiftId: string;
            shiftMean: number;
            shiftStandardDeviation: number;
        }>;
        publication: unknown;
    },
    input: NormalisationInput,
    publicationAt: Date
) =>
    existing.publication !== null &&
    normalisationValuesMatch(
        {
            examId: existing.examId,
            version: existing.version,
            publicationAt: existing.publicationAt,
            overallMean: existing.overallMean,
            overallStandardDeviation: existing.overallStandardDeviation,
            expectedResultCount: existing.expectedResultCount,
            shifts: existing.shifts
        },
        { ...input, publicationAt, shifts: input.shifts }
    );

export const registerNormalisationVersion = async (
    input: NormalisationInput,
    now = new Date()
) => {
    const publicationAt = new Date(input.publicationAt);
    const existing = await prisma.normalisationVersion.findUnique({
        where: {
            examId_version: { examId: input.examId, version: input.version }
        },
        include: { shifts: true, publication: true }
    });
    if (existing) {
        if (!normalisationMatches(existing, input, publicationAt)) {
            throw new Error("NORMALISATION_VERSION_CONFLICT");
        }
        return { normalisationVersion: existing, duplicate: true };
    }
    if (publicationAt.getTime() <= now.getTime()) {
        throw new Error("PUBLICATION_TIME_MUST_BE_IN_FUTURE");
    }

    try {
        return await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`
                SELECT pg_advisory_xact_lock(hashtext(${`result-normalisation:${input.examId}`}))
            `;
            const concurrent = await tx.normalisationVersion.findUnique({
                where: {
                    examId_version: { examId: input.examId, version: input.version }
                },
                include: { shifts: true, publication: true }
            });
            if (concurrent) {
                if (!normalisationMatches(concurrent, input, publicationAt)) {
                    throw new Error("NORMALISATION_VERSION_CONFLICT");
                }
                return { normalisationVersion: concurrent, duplicate: true };
            }

            const latest = await tx.normalisationVersion.findFirst({
                where: { examId: input.examId },
                orderBy: { version: "desc" },
                select: { version: true, publicationAt: true }
            });
            if (
                latest &&
                (
                    input.version <= latest.version ||
                    publicationAt.getTime() <= latest.publicationAt.getTime()
                )
            ) {
                throw new Error("NORMALISATION_VERSION_ORDER_INVALID");
            }

            const normalisationVersion = await tx.normalisationVersion.create({
                data: {
                    examId: input.examId,
                    version: input.version,
                    publicationAt,
                    overallMean: input.overallMean,
                    overallStandardDeviation: input.overallStandardDeviation,
                    expectedResultCount: input.expectedResultCount,
                    shifts: {
                        create: input.shifts.map((shift) => ({
                            shiftId: shift.shiftId,
                            shiftMean: shift.shiftMean,
                            shiftStandardDeviation: shift.shiftStandardDeviation
                        }))
                    },
                    publication: { create: {} }
                },
                include: { shifts: true, publication: true }
            });
            return { normalisationVersion, duplicate: false };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const concurrent = await prisma.normalisationVersion.findUnique({
            where: {
                examId_version: { examId: input.examId, version: input.version }
            },
            include: { shifts: true, publication: true }
        });
        if (!concurrent) throw error;
        if (!normalisationMatches(concurrent, input, publicationAt)) {
            throw new Error("NORMALISATION_VERSION_CONFLICT");
        }
        return { normalisationVersion: concurrent, duplicate: true };
    }
};

export const processEvaluationCompleted = async (
    event: EvaluationCompletedEvent
) => {
    const identity = eventIdentity(event);
    const findDisposition = (stored: Parameters<typeof storedIdentity>[0] | null) =>
        getEvaluationDisposition(
            stored ? storedIdentity(stored) : null,
            identity
        );
    const existing = await prisma.evaluationInput.findFirst({
        where: {
            OR: [
                { eventId: event.eventId },
                { evaluationId: event.data.evaluationId }
            ]
        }
    });
    if (existing) {
        if (findDisposition(existing) === "DUPLICATE") {
            return { evaluationInput: existing, duplicate: true };
        }
        throw new Error("EVALUATION_EVENT_CONFLICT");
    }

    try {
        const evaluationInput = await prisma.evaluationInput.create({
            data: {
                eventId: event.eventId,
                evaluationId: identity.evaluationId,
                examId: identity.examId,
                shiftId: identity.shiftId,
                applicationId: identity.applicationId,
                candidateId: identity.candidateId,
                dateOfBirth: new Date(identity.dateOfBirth),
                rawMarks: identity.rawMarks,
                wrongAnswerCount: identity.wrongAnswerCount,
                answerKeyVersion: identity.answerKeyVersion,
                evaluatedAt: new Date(identity.occurredAt)
            }
        });
        return { evaluationInput, duplicate: false };
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const concurrent = await prisma.evaluationInput.findFirst({
            where: {
                OR: [
                    { eventId: event.eventId },
                    { evaluationId: event.data.evaluationId }
                ]
            }
        });
        if (!concurrent) throw error;
        if (findDisposition(concurrent) !== "DUPLICATE") {
            throw new Error("EVALUATION_EVENT_CONFLICT");
        }
        return { evaluationInput: concurrent, duplicate: true };
    }
};

export const createResultRevision = async (
    evaluationId: string,
    applicationId: string,
    reason: string
) => {
    const input = await prisma.evaluationInput.findUnique({
        where: { evaluationId }
    });
    if (!input) throw new Error("EVALUATION_INPUT_NOT_FOUND");
    if (input.applicationId !== applicationId) {
        throw new Error("REVISION_APPLICATION_MISMATCH");
    }

    const existing = await prisma.resultRevision.findUnique({
        where: { evaluationInputId: input.id }
    });
    const disposition = getRevisionDisposition(
        existing,
        applicationId,
        reason
    );
    if (disposition === "DUPLICATE") {
        return { revision: existing, duplicate: true };
    }
    if (disposition === "CONFLICT") {
        throw new Error("RESULT_REVISION_CONFLICT");
    }

    try {
        const revision = await prisma.resultRevision.create({
            data: {
                examId: input.examId,
                applicationId,
                evaluationInputId: input.id,
                reason
            }
        });
        return { revision, duplicate: false };
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const concurrent = await prisma.resultRevision.findUnique({
            where: { evaluationInputId: input.id }
        });
        if (!concurrent) throw error;
        const concurrentDisposition = getRevisionDisposition(
            concurrent,
            applicationId,
            reason
        );
        if (concurrentDisposition === "DUPLICATE") {
            return { revision: concurrent, duplicate: true };
        }
        throw new Error("RESULT_REVISION_CONFLICT");
    }
};

type PublicationResult =
    | { status: "PUBLISHED"; resultCount: number }
    | { status: "WAITING_FOR_RESULTS"; expectedResultCount: number; actualResultCount: number }
    | { status: "WAITING_FOR_PREVIOUS_VERSION" }
    | { status: "ALREADY_PUBLISHED" };

const publishOne = async (
    publicationId: string,
    now: Date
): Promise<PublicationResult> => prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
        SELECT id
        FROM result_publications
        WHERE id = ${publicationId}
        FOR UPDATE
    `;
    const publication = await tx.resultPublication.findUnique({
        where: { id: publicationId },
        include: {
            normalisationVersion: { include: { shifts: true } }
        }
    });
    if (!publication || publication.status === "PUBLISHED") {
        return { status: "ALREADY_PUBLISHED" };
    }

    const config = publication.normalisationVersion;
    if (config.publicationAt.getTime() > now.getTime()) {
        return {
            status: "WAITING_FOR_RESULTS",
            expectedResultCount: config.expectedResultCount,
            actualResultCount: 0
        };
    }
    const earlierScheduledVersion = await tx.resultPublication.findFirst({
        where: {
            status: "SCHEDULED",
            normalisationVersion: {
                examId: config.examId,
                version: { lt: config.version }
            }
        },
        select: { id: true }
    });
    if (earlierScheduledVersion) {
        return { status: "WAITING_FOR_PREVIOUS_VERSION" };
    }

    const inputs = await tx.evaluationInput.findMany({
        where: {
            examId: config.examId,
            receivedAt: { lte: now }
        },
        orderBy: [
            { evaluatedAt: "asc" },
            { receivedAt: "asc" },
            { id: "asc" }
        ]
    });
    const selected = new Map<string, {
        input: typeof inputs[number];
        revision: { id: string; reason: string } | null;
    }>();
    for (const input of inputs) {
        if (!selected.has(input.applicationId)) {
            selected.set(input.applicationId, { input, revision: null });
        }
    }

    const revisions = await tx.resultRevision.findMany({
        where: {
            examId: config.examId,
            createdAt: { lte: now },
            evaluationInput: { receivedAt: { lte: now } }
        },
        include: { evaluationInput: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }]
    });
    for (const revision of revisions) {
        selected.set(revision.applicationId, {
            input: revision.evaluationInput,
            revision: { id: revision.id, reason: revision.reason }
        });
    }

    if (selected.size < config.expectedResultCount) {
        return {
            status: "WAITING_FOR_RESULTS",
            expectedResultCount: config.expectedResultCount,
            actualResultCount: selected.size
        };
    }
    if (selected.size > config.expectedResultCount) {
        throw new Error("RESULT_COUNT_EXCEEDS_PUBLICATION_EXPECTATION");
    }

    const shiftNormalisations = new Map(
        config.shifts.map((shift) => [shift.shiftId, shift])
    );
    const prepared = [...selected.values()].map(({ input, revision }) => {
        const shift = shiftNormalisations.get(input.shiftId);
        if (!shift) throw new Error(`SHIFT_NORMALISATION_MISSING:${input.shiftId}`);
        const normalisedMarks = calculateNormalisedMarks(
            input.rawMarks,
            shift.shiftMean,
            shift.shiftStandardDeviation,
            config.overallMean,
            config.overallStandardDeviation
        );
        return {
            input,
            revision,
            normalisedMarks,
            applicationId: input.applicationId,
            wrongAnswerCount: input.wrongAnswerCount,
            dateOfBirth: input.dateOfBirth
        };
    });
    const ranked = rankCandidates(prepared);
    const publishedAt = now;
    await tx.resultSnapshot.createMany({
        data: ranked.map(({ candidate, meritRank }) => ({
            publicationId: publication.id,
            applicationId: candidate.input.applicationId,
            candidateId: candidate.input.candidateId,
            evaluationInputId: candidate.input.id,
            revisionId: candidate.revision?.id ?? null,
            rawMarks: candidate.input.rawMarks,
            wrongAnswerCount: candidate.input.wrongAnswerCount,
            dateOfBirth: candidate.input.dateOfBirth,
            normalisedMarks: candidate.normalisedMarks,
            meritRank,
            answerKeyVersion: candidate.input.answerKeyVersion,
            normalisationVersion: config.version,
            revisionReason: candidate.revision?.reason ?? null
        }))
    });

    const eventId = randomUUID();
    const payload = {
        eventId,
        eventType: "result.published",
        occurredAt: publishedAt.toISOString(),
        data: {
            publicationId: publication.id,
            examId: config.examId,
            normalisationVersion: config.version,
            publishedAt: publishedAt.toISOString(),
            resultCount: ranked.length
        }
    };
    await tx.resultOutboxEvent.create({
        data: { eventId, eventType: "result.published", payload }
    });
    await tx.resultPublication.update({
        where: { id: publication.id },
        data: { status: "PUBLISHED", publishedAt }
    });

    return { status: "PUBLISHED", resultCount: ranked.length };
}, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

export const publishScheduledResults = async (now = new Date()) => {
    const pending = await prisma.resultPublication.findMany({
        where: {
            status: "SCHEDULED",
            normalisationVersion: { publicationAt: { lte: now } }
        },
        orderBy: { createdAt: "asc" },
        take: 20,
        select: { id: true }
    });
    const outcomes: Array<{
        publicationId: string;
        result: PublicationResult;
    }> = [];
    for (const publication of pending) {
        outcomes.push({
            publicationId: publication.id,
            result: await publishOne(publication.id, now)
        });
    }
    return outcomes;
};

export const getPublishedResult = async (
    applicationId: string,
    now = new Date()
) => {
    const snapshots = await prisma.resultSnapshot.findMany({
        where: {
            applicationId,
            publication: { is: { status: "PUBLISHED" } }
        },
        include: {
            publication: {
                include: { normalisationVersion: true }
            }
        }
    });
    return snapshots
        .filter((snapshot) => isPublicationVisible(
            snapshot.publication.normalisationVersion.publicationAt,
            snapshot.publication.publishedAt,
            now
        ))
        .sort((left, right) =>
            right.normalisationVersion - left.normalisationVersion
        )[0] ?? null;
};

export const getPublishedCandidateResults = async (
    candidateId: string,
    now = new Date()
) => {
    const snapshots = await prisma.resultSnapshot.findMany({
        where: {
            candidateId,
            publication: { is: { status: "PUBLISHED" } }
        },
        include: {
            publication: {
                include: { normalisationVersion: true }
            }
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }]
    });

    const latestByApplication = new Map<string, typeof snapshots[number]>();
    for (const snapshot of snapshots) {
        if (
            !isPublicationVisible(
                snapshot.publication.normalisationVersion.publicationAt,
                snapshot.publication.publishedAt,
                now
            )
        ) {
            continue;
        }
        const current = latestByApplication.get(snapshot.applicationId);
        if (
            !current ||
            snapshot.normalisationVersion > current.normalisationVersion ||
            (
                snapshot.normalisationVersion === current.normalisationVersion &&
                snapshot.createdAt > current.createdAt
            )
        ) {
            latestByApplication.set(snapshot.applicationId, snapshot);
        }
    }

    return [...latestByApplication.values()]
        .sort((left, right) =>
            right.publication.publishedAt!.getTime() -
            left.publication.publishedAt!.getTime()
        )
        .map((snapshot) => ({
            applicationId: snapshot.applicationId,
            examId: snapshot.publication.normalisationVersion.examId,
            rawMarks: snapshot.rawMarks,
            normalisedMarks: snapshot.normalisedMarks,
            wrongAnswerCount: snapshot.wrongAnswerCount,
            meritRank: snapshot.meritRank,
            answerKeyVersion: snapshot.answerKeyVersion,
            normalisationVersion: snapshot.normalisationVersion,
            revisionReason: snapshot.revisionReason,
            publishedAt: snapshot.publication.publishedAt,
            publicationAt: snapshot.publication.normalisationVersion.publicationAt
        }));
};

export const getPublicationRecipients = async (
    publicationId: string,
    now = new Date()
) => {
    const publication = await prisma.resultPublication.findUnique({
        where: { id: publicationId },
        include: { normalisationVersion: true }
    });
    if (
        !publication ||
        !isPublicationVisible(
            publication.normalisationVersion.publicationAt,
            publication.publishedAt,
            now
        )
    ) {
        return null;
    }

    const recipients = await prisma.resultSnapshot.findMany({
        where: { publicationId },
        select: { candidateId: true, applicationId: true }
    });
    if (recipients.length !== publication.normalisationVersion.expectedResultCount) {
        throw new Error("RESULT_PUBLICATION_SNAPSHOT_COUNT_MISMATCH");
    }
    return {
        publicationId,
        examId: publication.normalisationVersion.examId,
        normalisationVersion: publication.normalisationVersion.version,
        recipients
    };
};

export const getPendingOutboxEvents = () =>
    prisma.resultOutboxEvent.findMany({
        where: { publishedAt: null },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: 50
    });

export const markOutboxEventPublished = (id: string) =>
    prisma.resultOutboxEvent.update({
        where: { id },
        data: {
            publishedAt: new Date(),
            attempts: { increment: 1 },
            lastError: null
        }
    });

export const recordOutboxPublishFailure = (id: string, error: unknown) =>
    prisma.resultOutboxEvent.update({
        where: { id },
        data: {
            attempts: { increment: 1 },
            lastError: (error instanceof Error ? error.message : String(error)).slice(0, 1000)
        }
    });
