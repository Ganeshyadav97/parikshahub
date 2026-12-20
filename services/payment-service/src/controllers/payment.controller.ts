
import type { Request, Response } from "express";
import { createPaymentSchema } from "../validators/payment.validator.js";
import {
    createPayment,
    getCandidatePayment,
    listCandidateFeeWaivers,
    listCandidatePayments
} from "../services/payment.service.js";
import { paymentCallbackSchema } from "../validators/payment.validator.js";
import { processPaymentCallback } from "../services/paymentCallback.service.js";
export const createPaymentController = async (
    req: Request,
    res: Response
) => {
    try {
        // 1. Validate request body
        const validation = createPaymentSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment details",
                errors: validation.error.issues
            });
        }

        // 2. Call payment service
        const payment = await createPayment({
            ...validation.data,
            candidateId: res.locals.candidateId as string
        });

        // 3. Return response
        return res.status(201).json({
            success: true,
            message: "Payment record created successfully",
            data: {
                id: payment.id,
                applicationId: payment.applicationId,
                amount: payment.amount,
                currency: payment.currency,
                status: payment.status,
                createdAt: payment.createdAt,
                updatedAt: payment.updatedAt
            }
        });

    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "IDEMPOTENCY_KEY_REUSED") {
                return res.status(409).json({
                    success: false,
                    message: "Idempotency key was already used with different request data"
                });
            }

            if (error.message === "APPLICATION_PAYMENT_CONFLICT") {
                return res.status(409).json({
                    success: false,
                    message: "A payment already exists for this application"
                });
            }

            if (error.message === "APPLICATION_NOT_FOUND") {
                return res.status(404).json({
                    success: false,
                    message: "Application not found"
                });
            }

            if (error.message === "APPLICATION_NOT_OWNED_BY_CANDIDATE") {
                return res.status(403).json({
                    success: false,
                    message: "Application does not belong to the authenticated candidate"
                });
            }

            if (error.message === "APPLICATION_OWNERSHIP_VERIFICATION_UNAVAILABLE") {
                return res.status(503).json({
                    success: false,
                    message: "Application ownership could not be verified"
                });
            }
        }

        console.error("Payment creation failed:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const getPagination = (req: Request) => {
    const pageValue = Number(req.query.page ?? 1);
    const limitValue = Number(req.query.limit ?? 20);
    if (
        !Number.isInteger(pageValue) ||
        !Number.isInteger(limitValue) ||
        pageValue < 1 ||
        limitValue < 1 ||
        limitValue > 100
    ) {
        return null;
    }
    return { page: pageValue, limit: limitValue };
};

export const candidatePaymentHistoryController = async (
    req: Request,
    res: Response
) => {
    const pagination = getPagination(req);
    if (!pagination) {
        return res.status(400).json({
            success: false,
            message: "page must be a positive integer and limit must be between 1 and 100"
        });
    }
    try {
        const result = await listCandidatePayments(
            res.locals.candidateId as string,
            pagination.page,
            pagination.limit
        );
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        console.error("Candidate payment history lookup failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve payment history"
        });
    }
};

export const candidatePaymentDetailsController = async (
    req: Request,
    res: Response
) => {
    const paymentId = req.params.paymentId;
    if (typeof paymentId !== "string") {
        return res.status(400).json({ success: false, message: "Invalid payment ID" });
    }
    try {
        const payment = await getCandidatePayment(
            res.locals.candidateId as string,
            paymentId
        );
        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found" });
        }
        return res.status(200).json({ success: true, data: payment });
    } catch (error) {
        console.error("Candidate payment lookup failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve payment"
        });
    }
};

export const candidateFeeWaiverHistoryController = async (
    _req: Request,
    res: Response
) => {
    try {
        const waivers = await listCandidateFeeWaivers(
            res.locals.candidateId as string
        );
        return res.status(200).json({ success: true, data: waivers });
    } catch (error) {
        console.error("Candidate fee-waiver history lookup failed:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve fee-waiver history"
        });
    }
};

export const paymentCallbackController = async (
    req: Request,
    res: Response
) => {
    try {
        const validation = paymentCallbackSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment callback",
                errors: validation.error.issues
            });
        }

        const result = await processPaymentCallback(validation.data);

        return res.status(200).json({
            success: true,
            message: result.duplicate
                ? "Duplicate callback ignored"
                : "Payment callback processed successfully",
            data: result
        });

    } catch (error) {
        if (error instanceof Error) {
            const errors: Record<string, { status: number; message: string }> = {
                INVALID_WEBHOOK_SIGNATURE: {
                    status: 401,
                    message: "Invalid webhook signature"
                },
                PAYMENT_NOT_FOUND: {
                    status: 404,
                    message: "Payment not found"
                },
                PAYMENT_AMOUNT_MISMATCH: {
                    status: 400,
                    message: "Payment amount mismatch"
                },
                PROVIDER_PAYMENT_ID_CONFLICT: {
                    status: 409,
                    message: "Provider payment ID is already associated with another payment"
                },
                PAYMENT_ALREADY_PROCESSED: {
                    status: 409,
                    message: "Payment already processed"
                }
            };

            const knownError = errors[error.message];

            if (knownError) {
                return res.status(knownError.status).json({
                    success: false,
                    message: knownError.message
                });
            }
        }

        console.error("Payment callback failed:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};