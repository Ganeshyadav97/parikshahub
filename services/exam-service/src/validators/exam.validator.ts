import { z } from "zod";

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format");

export const createExamSchema = z.object({
    code: z.string().trim().min(2).max(40),
    title: z.string().trim().min(3).max(200)
});

export const createShiftSchema = z.object({
    shiftCode: z.string().trim().min(1).max(30),
    examDate: z.iso.datetime(),
    startTime: timeSchema,
    endTime: timeSchema
}).refine((value) => value.endTime > value.startTime, {
    message: "End time must be later than start time",
    path: ["endTime"]
});

export const createDistrictSchema = z.object({
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(120)
});

export const createCentreSchema = z.object({
    centreCode: z.string().trim().min(2).max(30),
    name: z.string().trim().min(3).max(150),
    districtCode: z.string().trim().min(2).max(20)
});

export const setCapacitySchema = z.object({
    centreId: z.string().uuid(),
    shiftId: z.string().uuid(),
    seatCapacity: z.number().int().positive(),
    groundFloorSeats: z.number().int().nonnegative().default(0),
    scribeSupportedSeats: z.number().int().nonnegative().default(0)
}).refine((value) => value.groundFloorSeats <= value.seatCapacity, {
    message: "Ground-floor seats cannot exceed seat capacity",
    path: ["groundFloorSeats"]
}).refine((value) => value.scribeSupportedSeats <= value.seatCapacity, {
    message: "Scribe-supported seats cannot exceed seat capacity",
    path: ["scribeSupportedSeats"]
});

export const createQuestionSchema = z.object({
    examId: z.string().uuid(),
    questionCode: z.string().trim().min(1).max(40),
    prompt: z.string().trim().min(1).max(10000),
    marks: z.number().int().positive().default(1)
});

export const createAnswerKeyVersionSchema = z.object({
    examId: z.string().uuid(),
    items: z.array(z.object({
        questionId: z.string().uuid(),
        acceptedAnswers: z.array(z.string().trim().min(1).max(1000)).min(1)
    })).min(1)
}).refine((value) => new Set(value.items.map((item) => item.questionId)).size === value.items.length, {
    message: "Each question may appear only once in an answer key version",
    path: ["items"]
});

export type CreateExamInput = z.infer<typeof createExamSchema>;
export type CreateShiftInput = z.infer<typeof createShiftSchema>;
export type CreateDistrictInput = z.infer<typeof createDistrictSchema>;
export type CreateCentreInput = z.infer<typeof createCentreSchema>;
export type SetCapacityInput = z.infer<typeof setCapacitySchema>;
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type CreateAnswerKeyVersionInput = z.infer<typeof createAnswerKeyVersionSchema>;
