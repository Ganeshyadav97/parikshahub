import type { Request, Response } from "express";
import { z } from "zod";
import {
    applyFeeWaiver,
    reviewFeeWaiver,
    createRefund
} from "../services/waiverRefund.service.js";

export const applyFeeWaiverController = async (req: Request, res: Response) => {
    const schema = z.object({
        applicationId: z.string().uuid(),
        reason: z.string().min(3).optional()
    }).strict();
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, errors: parsed.error.issues });
    try {
        const waiver = await applyFeeWaiver({
            ...parsed.data,
            candidateId: res.locals.candidateId as string
        });
        return res.status(201).json({ success: true, data: waiver });
    } catch (error) {
        if (error instanceof Error) {
            const knownErrors: Record<string, { status: number; message: string }> = {
                APPLICATION_NOT_FOUND: {
                    status: 404,
                    message: "Application not found"
                },
                APPLICATION_NOT_OWNED_BY_CANDIDATE: {
                    status: 403,
                    message: "Application does not belong to the authenticated candidate"
                },
                APPLICATION_OWNERSHIP_VERIFICATION_UNAVAILABLE: {
                    status: 503,
                    message: "Application ownership could not be verified"
                },
                FEE_WAIVER_APPLICATION_CONFLICT: {
                    status: 409,
                    message: "A fee waiver already exists for a different candidate"
                }
            };
            const knownError = knownErrors[error.message];
            if (knownError) {
                return res.status(knownError.status).json({
                    success: false,
                    message: knownError.message
                });
            }
        }
        console.error("Fee waiver application failed:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};

export const reviewFeeWaiverController = async (req: Request, res: Response) => {
    const schema = z.object({
        status: z.enum(["APPROVED", "REJECTED"]),
        reason: z.string().min(3).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, errors: parsed.error.issues });
    try {
        const waiver = await reviewFeeWaiver(String(req.params.id), parsed.data.status, parsed.data.reason);
        return res.json({ success: true, data: waiver });
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "FEE_WAIVER_NOT_FOUND") {
                return res.status(404).json({ success: false, message: "Fee waiver not found" });
            }
            if (error.message === "FEE_WAIVER_ALREADY_REVIEWED") {
                return res.status(409).json({ success: false, message: "Fee waiver has already been reviewed" });
            }
        }
        console.error("Fee waiver review failed:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};

export const createRefundController = async (req: Request, res: Response) => {
    const schema = z.object({
        paymentId: z.string().uuid(),
        amount: z.number().int().positive(),
        idempotencyKey: z.string().min(10).max(100)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, errors: parsed.error.issues });

    try {
        const refund = await createRefund(parsed.data);
        return res.status(201).json({ success: true, data: refund });
    } catch (error) {
        if (error instanceof Error) {
            const knownErrors: Record<string, { status: number; message: string }> = {
                PAYMENT_NOT_FOUND: { status: 404, message: "Payment not found" },
                PAYMENT_NOT_REFUNDABLE: { status: 409, message: "Payment is not refundable" },
                INVALID_REFUND_AMOUNT: { status: 400, message: "Refund amount is invalid" },
                REFUND_IDEMPOTENCY_KEY_REUSED: { status: 409, message: "Idempotency key was reused with different refund details" }
            };
            const knownError = knownErrors[error.message];
            if (knownError) {
                return res.status(knownError.status).json({
                    success: false,
                    message: knownError.message
                });
            }
        }
        console.error("Refund creation failed:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};
