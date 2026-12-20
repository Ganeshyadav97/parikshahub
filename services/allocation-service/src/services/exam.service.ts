
import prisma from "../config/database.js";
import { Prisma } from "../../node_modules/.prisma/allocation-client/index.js";
import type { CreateExamShiftInput } from "../validators/exam.validator.js";

export const createExamShift = async (
    data: CreateExamShiftInput
) => {
    const examDate = new Date(data.examDate);

    const dayStart = new Date(examDate);
    dayStart.setUTCHours(0, 0, 0, 0);

    const nextDay = new Date(dayStart);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);

    return prisma.$transaction(
        async (tx) => {

            const existingShifts = await tx.examShift.findMany({
                where: {
                    examDate: {
                        gte: dayStart,
                        lt: nextDay
                    }
                },
                select: {
                    id: true,
                    shiftCode: true,
                    startTime: true,
                    endTime: true
                }
            });

            const overlappingShift = existingShifts.find((shift) => {
                return (
                    data.startTime < shift.endTime &&
                    data.endTime > shift.startTime
                );
            });

            if (overlappingShift) {
                throw new Error("EXAM_SHIFT_OVERLAP");
            }

            return tx.examShift.create({
                data: {
                    shiftCode: data.shiftCode,
                    examDate,
                    startTime: data.startTime,
                    endTime: data.endTime
                }
            });
        },
        {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable
        }
    );
};
