
import prisma from "../config/database.js";
import type { CreatePaymentInput } from "../validators/payment.validator.js";
import { randomUUID } from "node:crypto";
import { verifyApplicationOwnership } from "./applicationOwnership.service.js";
type CreatePaymentRecordInput = CreatePaymentInput & { candidateId: string };

export const createPayment = async (data: CreatePaymentRecordInput) => {
    await verifyApplicationOwnership(data.applicationId, data.candidateId);

    // 1. Check whether this request was already processed
    const existingPayment = await prisma.payment.findFirst({
        where: {
            OR: [
                { idempotencyKey: data.idempotencyKey },
                { applicationId: data.applicationId }
            ]
        }
    });

    if (existingPayment) {

        // Same key, but different request data
        if (
            existingPayment.idempotencyKey === data.idempotencyKey &&
            (
                existingPayment.candidateId !== data.candidateId ||
                existingPayment.applicationId !== data.applicationId ||
                existingPayment.amount !== data.amount
            )
        ) {
            throw new Error("IDEMPOTENCY_KEY_REUSED");
        }

        // Prevent another payment for the same application
        if (
            existingPayment.candidateId !== data.candidateId ||
            existingPayment.amount !== data.amount
        ) {
            throw new Error("APPLICATION_PAYMENT_CONFLICT");
        }

        return existingPayment;
    }

    try {
        // 2. Create a new payment
        const providerOrderId = `ORDER_${randomUUID()}`;
        const payment = await prisma.payment.create({
            data: {
                candidateId: data.candidateId,
                applicationId: data.applicationId,
                amount: data.amount,
                idempotencyKey: data.idempotencyKey,
                providerOrderId,
                status: "PENDING"
            }
        });

        return payment;

    } catch (error) {

        // 3. Handle concurrent duplicate requests
        if (
            error instanceof Error &&
            "code" in error &&
            error.code === "P2002"
        ) {
            const duplicatePayment = await prisma.payment.findFirst({
                where: {
                    OR: [
                        { idempotencyKey: data.idempotencyKey },
                        { applicationId: data.applicationId }
                    ]
                }
            });

            if (duplicatePayment) {
                if (
                    duplicatePayment.idempotencyKey === data.idempotencyKey &&
                    (
                        duplicatePayment.candidateId !== data.candidateId ||
                        duplicatePayment.applicationId !== data.applicationId ||
                        duplicatePayment.amount !== data.amount
                    )
                ) {
                    throw new Error("IDEMPOTENCY_KEY_REUSED");
                }

                if (
                    duplicatePayment.candidateId !== data.candidateId ||
                    duplicatePayment.amount !== data.amount
                ) {
                    throw new Error("APPLICATION_PAYMENT_CONFLICT");
                }

                return duplicatePayment;
            }
        }

        throw error;
    }
};

const candidatePaymentFields = {
    id: true,
    applicationId: true,
    amount: true,
    currency: true,
    status: true,
    createdAt: true,
    updatedAt: true
} as const;

export const listCandidatePayments = async (
    candidateId: string,
    page: number,
    limit: number
) => {
    const where = { candidateId };
    const [payments, total] = await prisma.$transaction([
        prisma.payment.findMany({
            where,
            select: candidatePaymentFields,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            skip: (page - 1) * limit,
            take: limit
        }),
        prisma.payment.count({ where })
    ]);
    return { payments, page, limit, total };
};

export const getCandidatePayment = (candidateId: string, paymentId: string) =>
    prisma.payment.findFirst({
        where: { id: paymentId, candidateId },
        select: candidatePaymentFields
    });

export const listCandidateFeeWaivers = (candidateId: string) =>
    prisma.feeWaiver.findMany({
        where: { candidateId },
        select: {
            id: true,
            applicationId: true,
            status: true,
            reason: true,
            reviewedAt: true,
            createdAt: true,
            updatedAt: true
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }]
    });
