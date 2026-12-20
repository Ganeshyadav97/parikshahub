import prisma from "../config/database.js";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentCallbackInput } from "../validators/payment.validator.js";

const verifySignature = (data: PaymentCallbackInput) => {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;

    if (!secret) {
        throw new Error("WEBHOOK_SECRET_NOT_CONFIGURED");
    }

    const payload = [
        data.providerEventId,
        data.providerOrderId,
        data.providerPaymentId,
        data.eventType,
        data.amount
    ].join("|");

    const expectedSignature = createHmac("sha256", secret)
        .update(payload)
        .digest("hex");

    const received = Buffer.from(data.signature, "hex");
    const expected = Buffer.from(expectedSignature, "hex");

    return (
        received.length === expected.length &&
        timingSafeEqual(received, expected)
    );
};

export const processPaymentCallback = async (
    data: PaymentCallbackInput
) => {
    // 1. Verify gateway signature
    if (!verifySignature(data)) {
        throw new Error("INVALID_WEBHOOK_SIGNATURE");
    }

    try {
        // 2. Process callback atomically
        return await prisma.$transaction(async (tx) => {

        // 3. Detect duplicate event
        const existingEvent = await tx.paymentCallback.findUnique({
            where: {
                providerEventId: data.providerEventId
            }
        });

        if (existingEvent) {
            return {
                duplicate: true,
                paymentId: existingEvent.paymentId
            };
        }

        // 4. Find corresponding payment
        const payment = await tx.payment.findUnique({
            where: {
                providerOrderId: data.providerOrderId
            }
        });

        if (!payment) {
            throw new Error("PAYMENT_NOT_FOUND");
        }

        // 5. Verify amount
        if (payment.amount !== data.amount) {
            throw new Error("PAYMENT_AMOUNT_MISMATCH");
        }

        // 6. Prevent payment ID reuse
        if (
            payment.providerPaymentId &&
            payment.providerPaymentId !== data.providerPaymentId
        ) {
            throw new Error("PROVIDER_PAYMENT_ID_CONFLICT");
        }

        if (payment.status !== "PENDING") {
            throw new Error("PAYMENT_ALREADY_PROCESSED");
        }

        // 7. Update payment status
        const updatedPayment = await tx.payment.update({
            where: {
                id: payment.id
            },
            data: {
                status: data.eventType === "payment.success"
                    ? "SUCCESS"
                    : "FAILED",
                providerPaymentId: data.providerPaymentId
            }
        });

        // 8. Record processed callback
        await tx.paymentCallback.create({
            data: {
                providerEventId: data.providerEventId,
                paymentId: payment.id,
                eventType: data.eventType,
                payload: {
                    providerOrderId: data.providerOrderId,
                    providerPaymentId: data.providerPaymentId,
                    amount: data.amount
                }
            }
        });

        await tx.outboxEvent.create({
            data: {
                eventType: data.eventType === "payment.success"
                    ? "payment.succeeded"
                    : "payment.failed",
                routingKey: data.eventType === "payment.success"
                    ? "payment.succeeded"
                    : "payment.failed",
                payload: {
                    paymentId: payment.id,
                    applicationId: payment.applicationId,
                    candidateId: payment.candidateId,
                    amount: payment.amount,
                    status: updatedPayment.status
                }
            }
        });

        return {
            duplicate: false,
            payment: updatedPayment
        };
        });
    } catch (error) {
        if (!(error instanceof Error && "code" in error && error.code === "P2002")) {
            throw error;
        }

        const existingEvent = await prisma.paymentCallback.findUnique({
            where: { providerEventId: data.providerEventId }
        });
        if (existingEvent) {
            return {
                duplicate: true,
                paymentId: existingEvent.paymentId
            };
        }

        const paymentUsingProviderId = await prisma.payment.findUnique({
            where: { providerPaymentId: data.providerPaymentId },
            select: { providerOrderId: true }
        });
        if (paymentUsingProviderId?.providerOrderId !== data.providerOrderId) {
            throw new Error("PROVIDER_PAYMENT_ID_CONFLICT");
        }
        throw error;
    }
};