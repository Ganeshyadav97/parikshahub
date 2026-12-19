import prisma from "../config/database.js";
import bcrypt from "bcryptjs";

interface LoginCandidateInput {
    email: string;
    password: string;
}

export const loginCandidate = async (data: LoginCandidateInput) => {

    // 1. Find candidate by email
    const candidate = await prisma.candidate.findUnique({
        where: {
            email: data.email
        }
    });

    // 2. Check whether candidate exists
    if (!candidate) {
        throw new Error("INVALID_CREDENTIALS");
    }

    // 3. Compare entered password with hashed password
    const isPasswordValid = await bcrypt.compare(
        data.password,
        candidate.password
    );

    if (!isPasswordValid) {
        throw new Error("INVALID_CREDENTIALS");
    }

    // 4. Return candidate without password
    const { password, ...candidateData } = candidate;

    return candidateData;
};