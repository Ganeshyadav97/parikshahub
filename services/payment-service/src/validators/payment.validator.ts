
import { z } from "zod";

export const createPaymentSchema = z.object({
    candidateId: z.string().uuid(),
    applicationId: z.string().uuid(),
    amount: z.number().int().positive(),
    idempotencyKey: z.string().min(10).max(100)
});

export type CreatePaymentInput = z.infer<
    typeof createPaymentSchema
>;

export const paymentCallbackSchema = z.object({
    providerEventId: z.string().min(1),
    providerOrderId: z.string().min(1),
    providerPaymentId: z.string().min(1),
    eventType: z.enum([
        "payment.success",
        "payment.failed"
    ]),
    amount: z.number().int().positive(),
    signature: z.string().min(1)
});

export type PaymentCallbackInput = z.infer<
    typeof paymentCallbackSchema
>;
