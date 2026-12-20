import { Router } from "express";
import {
    candidateFeeWaiverHistoryController,
    candidatePaymentDetailsController,
    candidatePaymentHistoryController,
    createPaymentController,
    paymentCallbackController
} from "../controllers/payment.controller.js";
import {
    applyFeeWaiverController,
    reviewFeeWaiverController,
    createRefundController
} from "../controllers/paymentExtra.controller.js";
import { requirePaymentAdminKey } from "../middlewares/adminAuth.middleware.js";
import { requireCandidate } from "../middlewares/candidateAuth.middleware.js";

const router = Router();

router.get("/", requireCandidate, candidatePaymentHistoryController);
router.get("/fee-waivers", requireCandidate, candidateFeeWaiverHistoryController);
router.post("/", requireCandidate, createPaymentController);

router.post("/webhook", paymentCallbackController);
router.post("/fee-waivers", requireCandidate, applyFeeWaiverController);
router.patch("/fee-waivers/:id", requirePaymentAdminKey, reviewFeeWaiverController);
router.post("/refunds", requirePaymentAdminKey, createRefundController);
router.get("/:paymentId/status", requireCandidate, candidatePaymentDetailsController);
router.get("/:paymentId", requireCandidate, candidatePaymentDetailsController);

export default router;
