import { Router } from "express";
import {
    createPaymentController,
    paymentCallbackController
} from "../controllers/payment.controller.js";

const router = Router();

router.post("/", createPaymentController);

router.post("/webhook", paymentCallbackController);

export default router;
