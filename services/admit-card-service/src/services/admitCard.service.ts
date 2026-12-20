import { createHash, createHmac, randomUUID } from "node:crypto";
import { Prisma } from "../../node_modules/.prisma/admit-card-client/index.js";
import prisma from "../config/database.js";
import { getObject, putObject } from "../config/objectStorage.js";
import type {
    AllocationCompletedEvent,
    AllocationRevokedEvent
} from "../contracts/allocationEvent.js";
import { getCandidateProfileForCard } from "./candidateProfile.js";
import { allocationEventDisposition, canVerifyCard } from "./cardState.js";
import { generateAdmitCardPdf } from "./pdfGenerator.js";

const getQrSecret = () => {
    const secret = process.env.QR_TOKEN_SECRET;
    if (!secret) throw new Error("QR_TOKEN_SECRET is not configured");
    return secret;
};

const createVerificationToken = (cardId: string, eventId: string) =>
    createHmac("sha256", getQrSecret())
        .update(`${cardId}:${eventId}`)
        .digest("base64url");

const hashVerificationToken = (token: string) =>
    createHash("sha256").update(token).digest("hex");

const isUniqueConstraintError = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002";

const createCardRecord = async (event: AllocationCompletedEvent) => {
    const assignedAt = new Date(event.data.assignedAt);
    const examDate = new Date(event.data.shift.examDate);
    if (
        Number.isNaN(assignedAt.getTime()) ||
        Number.isNaN(examDate.getTime())
    ) {
        throw new Error("INVALID_ALLOCATION_EVENT_DATE");
    }

    return prisma.$transaction(async (tx) => {
        const existingEventCard = await tx.admitCard.findUnique({
            where: { eventId: event.eventId }
        });
        if (existingEventCard) return existingEventCard;

        const latestCard = await tx.admitCard.findFirst({
            where: { applicationId: event.data.applicationId },
            orderBy: { revision: "desc" }
        });
        const revocation = await tx.allocationRevocation.findUnique({
            where: { applicationId: event.data.applicationId }
        });
        const disposition = allocationEventDisposition(
            null,
            latestCard,
            revocation?.occurredAt ?? null,
            assignedAt
        );
        const cardId = randomUUID();
        const token = createVerificationToken(cardId, event.eventId);

        if (disposition === "REVOKED") {
            return tx.admitCard.create({
                data: {
                    id: cardId,
                    eventId: event.eventId,
                    applicationId: event.data.applicationId,
                    candidateId: event.data.candidateId,
                    revision: (latestCard?.revision ?? 0) + 1,
                    status: "REVOKED",
                    verificationTokenHash: hashVerificationToken(token),
                    applicationNumber: event.data.applicationNumber,
                    assignedAt,
                    examDate,
                    shiftCode: event.data.shift.shiftCode,
                    startTime: event.data.shift.startTime,
                    endTime: event.data.shift.endTime,
                    centreName: event.data.centreName,
                    centreAddress: event.data.centreAddress,
                    seatNumber: event.data.seatNumber,
                    revokedAt: revocation?.occurredAt,
                    revocationReason: revocation?.reason
                }
            });
        }

        if (disposition === "SKIP") {
            if (latestCard) return latestCard;
            throw new Error("CARD_STATE_CONFLICT");
        }

        return tx.admitCard.create({
            data: {
                id: cardId,
                eventId: event.eventId,
                applicationId: event.data.applicationId,
                candidateId: event.data.candidateId,
                revision: (latestCard?.revision ?? 0) + 1,
                verificationTokenHash: hashVerificationToken(token),
                applicationNumber: event.data.applicationNumber,
                assignedAt,
                examDate,
                shiftCode: event.data.shift.shiftCode,
                startTime: event.data.shift.startTime,
                endTime: event.data.shift.endTime,
                centreName: event.data.centreName,
                centreAddress: event.data.centreAddress,
                seatNumber: event.data.seatNumber
            }
        });
    });
};

const getOrCreateCard = async (event: AllocationCompletedEvent) => {
    const existing = await prisma.admitCard.findUnique({
        where: { eventId: event.eventId }
    });
    if (existing) return existing;

    try {
        return await createCardRecord(event);
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const concurrent = await prisma.admitCard.findUnique({
            where: { eventId: event.eventId }
        });
        if (concurrent) return concurrent;
        throw error;
    }
};

export const processAllocationCompleted = async (
    event: AllocationCompletedEvent
) => {
    const card = await getOrCreateCard(event);
    if (card.eventId !== event.eventId || card.status !== "PROCESSING") {
        return { duplicate: true, status: card.status };
    }

    const [candidate, photo] = await Promise.all([
        getCandidateProfileForCard(event.data.candidateId),
        prisma.candidatePhoto.findUnique({
            where: { candidateId: event.data.candidateId }
        })
    ]);
    if (candidate.id !== event.data.candidateId) {
        throw new Error("ALLOCATION_CANDIDATE_MISMATCH");
    }
    if (!photo) throw new Error("CANDIDATE_PHOTO_NOT_FOUND");

    const photoBytes = await getObject(photo.objectKey);
    const token = createVerificationToken(card.id, card.eventId);
    const publicBaseUrl = process.env.PUBLIC_BASE_URL;
    if (!publicBaseUrl) throw new Error("PUBLIC_BASE_URL is not configured");
    const verificationUrl = new URL(
        `/api/admit-cards/verify?token=${encodeURIComponent(token)}`,
        publicBaseUrl
    ).toString();
    const pdf = await generateAdmitCardPdf({
        candidateName: candidate.fullName,
        applicationNumber: card.applicationNumber,
        examDate: card.examDate,
        shiftCode: card.shiftCode,
        startTime: card.startTime,
        endTime: card.endTime,
        centreName: card.centreName,
        centreAddress: card.centreAddress,
        seatNumber: card.seatNumber,
        photo: photoBytes,
        verificationUrl
    });
    const objectKey = `admit-cards/${card.applicationId}/${card.id}.pdf`;
    await putObject(objectKey, pdf, "application/pdf");

    await prisma.$transaction(async (tx) => {
        const revocation = await tx.allocationRevocation.findUnique({
            where: { applicationId: card.applicationId }
        });
        if (revocation && revocation.occurredAt >= card.assignedAt) {
            await tx.admitCard.updateMany({
                where: { id: card.id, status: "PROCESSING" },
                data: {
                    status: "REVOKED",
                    objectKey,
                    revokedAt: revocation.occurredAt,
                    revocationReason: revocation.reason
                }
            });
            return;
        }

        const generatedAt = new Date();
        const readyCard = await tx.admitCard.updateMany({
            where: { id: card.id, status: "PROCESSING" },
            data: {
                status: "READY",
                objectKey,
                generatedAt
            }
        });
        if (readyCard.count === 1) {
            const eventId = randomUUID();
            await tx.admitCardOutboxEvent.create({
                data: {
                    eventId,
                    eventType: "admit_card.generated",
                    routingKey: "admit_card.generated",
                    payload: {
                        cardId: card.id,
                        applicationId: card.applicationId,
                        candidateId: card.candidateId,
                        applicationNumber: card.applicationNumber,
                        generatedAt: generatedAt.toISOString()
                    }
                }
            });
        }
    });

    const finalCard = await prisma.admitCard.findUniqueOrThrow({
        where: { id: card.id },
        select: { status: true }
    });
    return { duplicate: false, status: finalCard.status };
};

export const processAllocationRevoked = async (
    event: AllocationRevokedEvent
) => {
    const occurredAt = new Date(event.data.revokedAt);
    if (Number.isNaN(occurredAt.getTime())) {
        throw new Error("INVALID_ALLOCATION_REVOCATION_DATE");
    }

    await prisma.$transaction(async (tx) => {
        const prior = await tx.allocationRevocation.findUnique({
            where: { applicationId: event.data.applicationId }
        });
        if (prior?.eventId === event.eventId) return;
        if (prior && prior.occurredAt >= occurredAt) return;

        await tx.allocationRevocation.upsert({
            where: { applicationId: event.data.applicationId },
            update: {
                eventId: event.eventId,
                occurredAt,
                reason: event.data.reason
            },
            create: {
                applicationId: event.data.applicationId,
                eventId: event.eventId,
                occurredAt,
                reason: event.data.reason
            }
        });
        await tx.admitCard.updateMany({
            where: {
                applicationId: event.data.applicationId,
                assignedAt: { lte: occurredAt },
                status: { in: ["READY", "PROCESSING"] }
            },
            data: {
                status: "REVOKED",
                revokedAt: occurredAt,
                revocationReason: event.data.reason
            }
        });
    });
};

export const uploadCandidatePhoto = async (
    candidateId: string,
    contentType: string,
    body: Buffer
) => {
    const detectedType = body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
        ? "image/jpeg"
        : body.subarray(0, 8).equals(Buffer.from([
            0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
        ]))
            ? "image/png"
            : null;
    if (!detectedType || detectedType !== contentType) {
        throw new Error("UNSUPPORTED_CANDIDATE_PHOTO");
    }

    const extension = detectedType === "image/jpeg" ? "jpg" : "png";
    const objectKey = `candidate-photos/${candidateId}/${randomUUID()}.${extension}`;
    await putObject(objectKey, body, detectedType);
    const photo = await prisma.candidatePhoto.upsert({
        where: { candidateId },
        update: { objectKey, contentType: detectedType, uploadedAt: new Date() },
        create: { candidateId, objectKey, contentType: detectedType }
    });
    return { uploadedAt: photo.uploadedAt };
};

export const getCandidateAdmitCards = (candidateId: string) =>
    prisma.admitCard.findMany({
        where: { candidateId },
        orderBy: [{ assignedAt: "desc" }, { revision: "desc" }],
        select: {
            id: true,
            applicationId: true,
            applicationNumber: true,
            status: true,
            examDate: true,
            shiftCode: true,
            centreName: true,
            seatNumber: true,
            generatedAt: true,
            revokedAt: true
        }
    });

export const getCandidateAdmitCardPdf = async (
    applicationId: string,
    candidateId: string
) => {
    const card = await prisma.admitCard.findFirst({
        where: {
            applicationId,
            candidateId,
            status: "READY"
        },
        orderBy: { revision: "desc" }
    });
    if (!card || !card.objectKey) throw new Error("ADMIT_CARD_NOT_FOUND");
    return {
        applicationNumber: card.applicationNumber,
        content: await getObject(card.objectKey)
    };
};

export const verifyAdmitCardQr = async (token: string) => {
    const card = await prisma.admitCard.findUnique({
        where: { verificationTokenHash: hashVerificationToken(token) },
        select: { status: true }
    });
    return {
        valid: card !== null && canVerifyCard(card.status)
    };
};

export const revokeAdmitCard = async (
    applicationId: string,
    reason: string
) => {
    const latest = await prisma.admitCard.findFirst({
        where: { applicationId },
        orderBy: { revision: "desc" }
    });
    if (!latest) throw new Error("ADMIT_CARD_NOT_FOUND");
    if (latest.status === "REVOKED") return { status: "REVOKED" as const };

    await prisma.admitCard.update({
        where: { id: latest.id },
        data: {
            status: "REVOKED",
            revokedAt: new Date(),
            revocationReason: reason
        }
    });
    return { status: "REVOKED" as const };
};
