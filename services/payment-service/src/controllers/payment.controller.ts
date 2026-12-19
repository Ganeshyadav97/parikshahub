
import type { Request, Response } from "express";
import { createPaymentSchema } from "../validators/payment.validator.js";
import { createPayment } from "../services/payment.service.js";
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
        const payment = await createPayment(validation.data);

        // 3. Return response
        return res.status(201).json({
            success: true,
            message: "Payment record created successfully",
            data: payment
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
        }

        console.error("Payment creation failed:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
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