import { z } from "zod";

export const paymentEligibilityEventSchema = z.object({
    eventId: z.string().uuid(),
    eventType: z.enum([
        "payment.succeeded",
        "payment.failed",
        "payment.refunded",
        "fee_waiver.approved",
        "fee_waiver.rejected"
    ]),
    applicationId: z.string().uuid(),
    candidateId: z.string().uuid(),
    occurredAt: z.iso.datetime()
});

export type PaymentEligibilityEvent = z.infer<typeof paymentEligibilityEventSchema>;
