import prisma from "../config/database.js";
import type { Prisma } from "../../node_modules/.prisma/exam-client/index.js";
import type {
    CreateAnswerKeyVersionInput,
    CreateCentreInput,
    CreateDistrictInput,
    CreateExamInput,
    CreateQuestionInput,
    CreateShiftInput,
    SetCapacityInput
} from "../validators/exam.validator.js";

const lockExamForUpdate = async (tx: Prisma.TransactionClient, examId: string) => {
    await tx.$queryRaw`SELECT id FROM exams WHERE id = ${examId} FOR UPDATE`;
    const exam = await tx.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new Error("EXAM_NOT_FOUND");
    if (exam.status !== "DRAFT") throw new Error("EXAM_FINALIZED");
};

export const createExam = (data: CreateExamInput) =>
    prisma.exam.create({ data });

export const listExams = () =>
    prisma.exam.findMany({
        orderBy: { createdAt: "desc" },
        include: {
            shifts: { orderBy: [{ examDate: "asc" }, { startTime: "asc" }] },
            questions: true,
            answerKeyVersions: { orderBy: { version: "desc" }, take: 1 }
        }
    });

export const getExam = async (id: string) => {
    const exam = await prisma.exam.findUnique({
        where: { id },
        include: {
            shifts: {
                orderBy: [{ examDate: "asc" }, { startTime: "asc" }],
                include: {
                    capacities: {
                        include: {
                            centre: { include: { district: true } }
                        }
                    }
                }
            },
            questions: true,
            answerKeyVersions: {
                orderBy: { version: "desc" },
                include: { items: { include: { question: true } } }
            }
        }
    });
    if (!exam) throw new Error("EXAM_NOT_FOUND");
    return exam;
};

export const createShift = async (examId: string, data: CreateShiftInput) => {
    const requestedDate = new Date(data.examDate);
    const examDate = new Date(Date.UTC(
        requestedDate.getUTCFullYear(),
        requestedDate.getUTCMonth(),
        requestedDate.getUTCDate()
    ));

    return prisma.$transaction(async (tx) => {
        await lockExamForUpdate(tx, examId);
        await tx.$executeRaw`
            SELECT pg_advisory_xact_lock(hashtext(${`${examId}:${examDate.toISOString()}`}))
        `;

        const sameDayShifts = await tx.examShift.findMany({
            where: { examId, examDate },
            select: { startTime: true, endTime: true }
        });
        const overlaps = sameDayShifts.some((shift) =>
            data.startTime < shift.endTime && data.endTime > shift.startTime
        );
        if (overlaps) throw new Error("EXAM_SHIFT_OVERLAP");

        return tx.examShift.create({
            data: {
                examId,
                shiftCode: data.shiftCode,
                examDate,
                startTime: data.startTime,
                endTime: data.endTime
            }
        });
    });
};

export const createDistrict = (data: CreateDistrictInput) =>
    prisma.district.create({ data });

export const createCentre = async (data: CreateCentreInput) => {
    const district = await prisma.district.findUnique({
        where: { code: data.districtCode },
        select: { code: true }
    });
    if (!district) throw new Error("DISTRICT_NOT_FOUND");
    return prisma.centre.create({ data });
};

export const setCentreShiftCapacity = async (data: SetCapacityInput) =>
    prisma.$transaction(async (tx) => {
        const shift = await tx.examShift.findUnique({
            where: { id: data.shiftId },
            select: { examId: true }
        });
        if (!shift) throw new Error("EXAM_SHIFT_NOT_FOUND");
        const centre = await tx.centre.findUnique({
            where: { id: data.centreId },
            select: { id: true }
        });
        if (!centre) throw new Error("CENTRE_NOT_FOUND");
        await lockExamForUpdate(tx, shift.examId);

        return tx.centreShiftCapacity.upsert({
            where: {
                centreId_shiftId: {
                    centreId: data.centreId,
                    shiftId: data.shiftId
                }
            },
            update: {
                seatCapacity: data.seatCapacity,
                groundFloorSeats: data.groundFloorSeats,
                scribeSupportedSeats: data.scribeSupportedSeats
            },
            create: data
        });
    });

export const createQuestion = async (data: CreateQuestionInput) =>
    prisma.$transaction(async (tx) => {
        await lockExamForUpdate(tx, data.examId);
        return tx.question.create({ data });
    });

export const createAnswerKeyVersion = async (
    data: CreateAnswerKeyVersionInput
) => prisma.$transaction(async (tx) => {
    await lockExamForUpdate(tx, data.examId);
    const questionIds = data.items.map((item) => item.questionId);
    const questions = await tx.question.findMany({
        where: { examId: data.examId, id: { in: questionIds } },
        select: { id: true }
    });
    if (questions.length !== questionIds.length) {
        throw new Error("ANSWER_KEY_QUESTION_MISMATCH");
    }

    const latestVersion = await tx.answerKeyVersion.findFirst({
        where: { examId: data.examId },
        orderBy: { version: "desc" },
        select: { version: true }
    });
    return tx.answerKeyVersion.create({
        data: {
            examId: data.examId,
            version: (latestVersion?.version ?? 0) + 1,
            items: {
                create: data.items.map((item) => ({
                    questionId: item.questionId,
                    acceptedAnswers: item.acceptedAnswers
                }))
            }
        },
        include: { items: true }
    });
});

export const finalizeExam = async (examId: string) =>
    prisma.$transaction(async (tx) => {
        await lockExamForUpdate(tx, examId);
        const [shifts, questions, latestKey] = await Promise.all([
            tx.examShift.findMany({
                where: { examId },
                select: { id: true, capacities: { select: { id: true } } }
            }),
            tx.question.findMany({ where: { examId }, select: { id: true } }),
            tx.answerKeyVersion.findFirst({
                where: { examId },
                orderBy: { version: "desc" },
                include: { items: { select: { questionId: true } } }
            })
        ]);
        if (shifts.length === 0) throw new Error("EXAM_REQUIRES_SHIFT");
        if (shifts.some((shift) => shift.capacities.length === 0)) {
            throw new Error("EXAM_SHIFT_REQUIRES_CAPACITY");
        }
        if (questions.length === 0) throw new Error("EXAM_REQUIRES_QUESTIONS");
        if (!latestKey) throw new Error("EXAM_REQUIRES_ANSWER_KEY");
        const keyedQuestions = new Set(latestKey.items.map((item) => item.questionId));
        if (questions.some((question) => !keyedQuestions.has(question.id))) {
            throw new Error("ANSWER_KEY_INCOMPLETE");
        }
        return tx.exam.update({
            where: { id: examId },
            data: { status: "FINALIZED", finalizedAt: new Date() }
        });
    });
