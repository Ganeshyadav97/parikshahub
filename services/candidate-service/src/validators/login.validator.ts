import { z } from "zod";

export const loginCandidateSchema = z.object({
    email: z.email().trim().toLowerCase(),
    password: z.string().min(1)
});