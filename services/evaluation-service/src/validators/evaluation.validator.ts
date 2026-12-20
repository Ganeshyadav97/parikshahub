import { z } from "zod";

const answerKeyQuestionSchema = z.object({
    questionNumber: z.string().trim().min(1).max(20),
    acceptedAnswers: z.array(z.string().trim().min(1).max(20)).max(20),
    isDropped: z.boolean().default(false)
}).refine(
    (question) => question.isDropped || question.acceptedAnswers.length > 0,
    { message: "Non-dropped questions require at least one accepted answer" }
);

export const answerKeySchema = z.object({
    examId: z.string().uuid(),
    version: z.number().int().positive(),
    questions: z.array(answerKeyQuestionSchema).min(1).max(500)
}).refine(
    (data) => new Set(data.questions.map((question) =>
        question.questionNumber
    )).size === data.questions.length,
    {
        message: "Question numbers must be unique",
        path: ["questions"]
    }
);

export const scanBatchSchema = z.object({
    examId: z.string().uuid(),
    shiftId: z.string().uuid(),
    externalBatchId: z.string().trim().min(1).max(120),
    idempotencyKey: z.string().trim().min(8).max(200),
    answerKeyVersion: z.number().int().positive(),
    expectedSheetCount: z.number().int().positive().max(10000)
});

export const answerSheetMetadataSchema = z.object({
    externalSheetId: z.string().trim().min(1).max(120),
    candidateId: z.string().uuid(),
    applicationId: z.string().uuid(),
    dateOfBirth: z.string().datetime(),
    responses: z.record(
        z.string().trim().min(1).max(20),
        z.string().trim().max(20).nullable()
    )
});

export type AnswerKeyInput = z.infer<typeof answerKeySchema>;
export type ScanBatchInput = z.infer<typeof scanBatchSchema>;
export type AnswerSheetMetadataInput = z.infer<typeof answerSheetMetadataSchema>;
