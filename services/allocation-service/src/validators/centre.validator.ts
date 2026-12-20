
import { z } from "zod";

export const createCentreSchema = z.object({
    centreCode: z.string().trim().min(3).max(30),
    name: z.string().trim().min(3).max(150),
    districtCode: z.string().trim().min(2).max(20),
    address: z.string().trim().min(5).max(500),

    seats: z.array(
        z.object({
            shiftId: z.string().uuid(),
            seatNumber: z.string().trim().min(1).max(20),
            groundFloorAccess: z.boolean().default(false),
            scribeSupported: z.boolean().default(false)
        })
    ).min(1)
}).refine(
    (data) => {
        const keys = data.seats.map(
            seat => `${seat.shiftId}:${seat.seatNumber}`
        );

        return new Set(keys).size === keys.length;
    },
    {
        message: "Duplicate seat numbers found for the same shift",
        path: ["seats"]
    }
);

export const updateCentreAddressSchema = z.object({
    address: z.string().trim().min(5).max(500)
});

export type CreateCentreInput = z.infer<typeof createCentreSchema>;
export type UpdateCentreAddressInput = z.infer<typeof updateCentreAddressSchema>;
