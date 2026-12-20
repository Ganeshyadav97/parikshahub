import { z } from "zod";

export const evaluationCompletedEventSchema = z.object({
    eventId: z.string().uuid(),
    eventType: z.literal("evaluation.completed"),
    occurredAt: z.string().datetime(),
    data: z.object({
        evaluationId: z.string().uuid(),
        scanBatchId: z.string().uuid(),
        answerSheetId: z.string().uuid(),
        candidateId: z.string().uuid(),
        applicationId: z.string().uuid(),
        examId: z.string().uuid(),
        shiftId: z.string().uuid(),
        dateOfBirth: z.string().datetime(),
        rawMarks: z.number().finite(),
        wrongAnswerCount: z.number().int().nonnegative(),
        answerKeyVersion: z.number().int().positive()
    })
});

export type EvaluationCompletedEvent = z.infer<
    typeof evaluationCompletedEventSchema
>;
