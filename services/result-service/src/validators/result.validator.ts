import { z } from "zod";

const shiftNormalisationSchema = z.object({
    shiftId: z.string().uuid(),
    shiftMean: z.number().finite(),
    shiftStandardDeviation: z.number().finite().positive()
});

export const normalisationSchema = z.object({
    examId: z.string().uuid(),
    version: z.number().int().positive(),
    publicationAt: z.string().datetime(),
    overallMean: z.number().finite(),
    overallStandardDeviation: z.number().finite().positive(),
    expectedResultCount: z.number().int().positive(),
    shifts: z.array(shiftNormalisationSchema).min(1)
}).refine(
    (input) => new Set(input.shifts.map((shift) => shift.shiftId)).size ===
        input.shifts.length,
    {
        message: "Shift IDs must be unique",
        path: ["shifts"]
    }
);

export const revisionSchema = z.object({
    applicationId: z.string().uuid(),
    evaluationId: z.string().uuid(),
    reason: z.string().trim().min(5).max(1000)
});

export type NormalisationInput = z.infer<typeof normalisationSchema>;
export type RevisionInput = z.infer<typeof revisionSchema>;
