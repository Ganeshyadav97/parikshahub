import type { Request, Response } from "express";
import { paymentEligibilityEventSchema } from "../validators/eligibility.validator.js";
import { processPaymentEligibilityEvent } from "../services/allocation.service.js";

export const paymentEligibilityController = async (
    req: Request,
    res: Response
) => {
    const parsed = paymentEligibilityEventSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid payment eligibility event",
            errors: parsed.error.issues
        });
    }

    try {
        const result = await processPaymentEligibilityEvent(parsed.data);
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "APPLICATION_NOT_FOUND") {
                return res.status(404).json({ success: false, message: "Application not found" });
            }
            if (
                error.message === "APPLICATION_CANDIDATE_MISMATCH" ||
                error.message === "EVENT_ID_REUSE_CONFLICT"
            ) {
                return res.status(409).json({ success: false, message: "Eligibility event conflicts with existing application data" });
            }
            if (error.message === "ELIGIBILITY_ALLOCATION_FAILED") {
                return res.status(503).json({ success: false, message: "Eligibility was recorded, but allocation needs retry" });
            }
        }

        console.error("Payment eligibility event processing failed:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};
