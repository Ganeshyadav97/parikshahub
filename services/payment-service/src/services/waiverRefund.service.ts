import prisma from "../config/database.js";
import type { Prisma } from "../../node_modules/.prisma/payment-client/index.js";
import { verifyApplicationOwnership } from "./applicationOwnership.service.js";

const isUniqueConstraintError = (error: unknown) =>
    error instanceof Error && "code" in error && error.code === "P2002";

export const applyFeeWaiver = async (data: {
    candidateId: string;
    applicationId: string;
    reason?: string;
}) => {
    await verifyApplicationOwnership(data.applicationId, data.candidateId);

    const existing = await prisma.feeWaiver.findUnique({
        where: { applicationId: data.applicationId }
    });
    if (existing) {
        if (existing.candidateId !== data.candidateId) {
            throw new Error("FEE_WAIVER_APPLICATION_CONFLICT");
        }
        return existing;
    }

    try {
        return await prisma.feeWaiver.create({ data });
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const duplicate = await prisma.feeWaiver.findUnique({
            where: { applicationId: data.applicationId }
        });
        if (duplicate?.candidateId === data.candidateId) return duplicate;
        if (duplicate) throw new Error("FEE_WAIVER_APPLICATION_CONFLICT");
        throw error;
    }
};

export const reviewFeeWaiver = async (
    waiverId: string,
    status: "APPROVED" | "REJECTED",
    reason?: string
) => prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const updated = await tx.feeWaiver.updateMany({
        where: { id: waiverId, status: "PENDING" },
        data: {
            status,
            reason,
            reviewedAt: new Date()
        }
    });
    if (updated.count === 0) {
        const existing = await tx.feeWaiver.findUnique({ where: { id: waiverId } });
        if (!existing) throw new Error("FEE_WAIVER_NOT_FOUND");
        if (existing.status === status) return existing;
        throw new Error("FEE_WAIVER_ALREADY_REVIEWED");
    }

    const waiver = await tx.feeWaiver.findUniqueOrThrow({
        where: { id: waiverId }
    });

    await tx.outboxEvent.create({
        data: {
            eventType: status === "APPROVED"
                ? "fee_waiver.approved"
                : "fee_waiver.rejected",
            routingKey: status === "APPROVED"
                ? "fee_waiver.approved"
                : "fee_waiver.rejected",
            payload: {
                waiverId: waiver.id,
                candidateId: waiver.candidateId,
                applicationId: waiver.applicationId,
                status
            }
        }
    });

    return waiver;
});

export const createRefund = async (data: {
    paymentId: string;
    amount: number;
    idempotencyKey: string;
}) => {
    try {
        return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
            const existing = await tx.refund.findUnique({
                where: { idempotencyKey: data.idempotencyKey }
            });
            if (existing) {
                if (
                    existing.paymentId !== data.paymentId ||
                    existing.amount !== data.amount
                ) {
                    throw new Error("REFUND_IDEMPOTENCY_KEY_REUSED");
                }
                return existing;
            }

            const payment = await tx.payment.findUnique({
                where: { id: data.paymentId }
            });
            if (!payment) throw new Error("PAYMENT_NOT_FOUND");
            if (payment.status !== "SUCCESS") throw new Error("PAYMENT_NOT_REFUNDABLE");
            if (data.amount <= 0 || data.amount > payment.amount) {
                throw new Error("INVALID_REFUND_AMOUNT");
            }

            const refund = await tx.refund.create({
                data: {
                    ...data,
                    status: "SUCCESS"
                }
            });
            await tx.payment.update({
                where: { id: payment.id },
                data: { status: "REFUNDED" }
            });
            await tx.outboxEvent.create({
                data: {
                    eventType: "payment.refunded",
                    routingKey: "payment.refunded",
                    payload: {
                        refundId: refund.id,
                        paymentId: payment.id,
                        applicationId: payment.applicationId,
                        candidateId: payment.candidateId,
                        amount: refund.amount
                    }
                }
            });

            return refund;
        });
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const duplicate = await prisma.refund.findUnique({
            where: { idempotencyKey: data.idempotencyKey }
        });
        if (!duplicate) throw error;
        if (
            duplicate.paymentId !== data.paymentId ||
            duplicate.amount !== data.amount
        ) {
            throw new Error("REFUND_IDEMPOTENCY_KEY_REUSED");
        }
        return duplicate;
    }
};
