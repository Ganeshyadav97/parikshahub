import { z } from "zod";

export const registerCandidateSchema = z.object({
    fullName: z.string().trim().min(3).max(100),

    email: z.string().trim().email().toLowerCase(),

    phone: z.string().regex(/^[0-9]{10}$/),

    dateOfBirth: z.string().datetime(),

    password: z.string().min(8).max(72)
});