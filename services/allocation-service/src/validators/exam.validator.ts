
import { z } from "zod";

export const createExamShiftSchema = z.object({
    shiftCode: z.string().trim().min(3).max(30),
    examDate: z.iso.datetime(),
    startTime: z.string().regex(
        /^([01]\d|2[0-3]):[0-5]\d$/,
        "Invalid start time. Use HH:mm format"
    ),
    endTime: z.string().regex(
        /^([01]\d|2[0-3]):[0-5]\d$/,
        "Invalid end time. Use HH:mm format"
    )
}).refine(
    (data) => data.endTime > data.startTime,
    {
        message: "End time must be later than start time",
        path: ["endTime"]
    }
);

export type CreateExamShiftInput = z.infer<
    typeof createExamShiftSchema
>;
