import prisma from "../config/database.js";
import bcrypt from "bcryptjs";
import { publishEvent } from "../events/publisher.js";
interface RegisterCandidateInput {
    fullName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
    password: string;
}

export const registerCandidate = async (
    data: RegisterCandidateInput
) => {

    // 1. Check existing candidate
    const existingCandidate = await prisma.candidate.findFirst({
        where: {
            OR: [
                { email: data.email },
                { phone: data.phone }
            ]
        },
        select: {
            email: true,
            phone: true
        }
    });

    if (existingCandidate) {
        if (existingCandidate.email === data.email) {
            throw new Error("EMAIL_ALREADY_EXISTS");
        }

        if (existingCandidate.phone === data.phone) {
            throw new Error("PHONE_ALREADY_EXISTS");
        }
    }

    // 2. Hash password
    const hashedPassword = await bcrypt.hash(data.password, 12);

    // 3. Create candidate
    const candidate = await prisma.candidate.create({
        data: {
            fullName: data.fullName,
            email: data.email,
            phone: data.phone,
            dateOfBirth: new Date(data.dateOfBirth),
            password: hashedPassword
        },
        select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            dateOfBirth: true,
            createdAt: true
        }
    });
    publishEvent("candidate.registered", {
        candidateId: candidate.id,
        fullName: candidate.fullName,
        email: candidate.email,
        registeredAt: candidate.createdAt
    });
    return candidate;
};
export const getCandidateProfile = async (candidateId: string) => {
    const candidate = await prisma.candidate.findUnique({
        where: {
            id: candidateId
        },
        select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            dateOfBirth: true,
            createdAt: true,
            updatedAt: true
        }
    });

    if (!candidate) {
        throw new Error("CANDIDATE_NOT_FOUND");
    }

    return candidate;
};

export const getAdmitCardCandidateProfile = async (candidateId: string) => {
    const candidate = await prisma.candidate.findUnique({
        where: { id: candidateId },
        select: {
            id: true,
            fullName: true
        }
    });

    if (!candidate) {
        throw new Error("CANDIDATE_NOT_FOUND");
    }

    return candidate;
};

export const getNotificationCandidateProfiles = (candidateIds: string[]) =>
    prisma.candidate.findMany({
        where: { id: { in: candidateIds } },
        select: {
            id: true,
            fullName: true,
            email: true,
            phone: true
        }
    });