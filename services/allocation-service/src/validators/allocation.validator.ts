
import { z } from "zod";

export const createApplicationSchema = z.object({
    candidateId: z.string().uuid(),

    applicationNumber: z.string()
        .trim()
        .min(5)
        .max(50),

    examShiftId: z.string().uuid(),

    needsGroundFloor: z.boolean().default(false),

    needsScribe: z.boolean().default(false),

    preferences: z.array(
        z.object({
            districtCode: z.string()
                .trim()
                .min(2)
                .max(20),

            preferenceRank: z.number()
                .int()
                .min(1)
                .max(3)
        })
    )
    .length(3)
    .refine(
        (items) =>
            new Set(items.map(item => item.preferenceRank)).size === 3,
        "Preference ranks must be unique"
    )
    .refine(
        (items) =>
            new Set(items.map(item => item.districtCode)).size === 3,
        "District preferences must be unique"
    )
});

export type CreateApplicationInput = z.infer<
    typeof createApplicationSchema
>;
