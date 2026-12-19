
import prisma from "../config/database.js";
import { Prisma } from "@prisma/client";
import type { CreatePaymentInput } from "../validators/payment.validator.js";
import { randomUUID } from "node:crypto";
export const createPayment = async (data: CreatePaymentInput) => {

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
        const providerOrderId = `ORDER_${crypto.randomUUID()}`;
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
            error instanceof Prisma.PrismaClientKnownRequestError &&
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
