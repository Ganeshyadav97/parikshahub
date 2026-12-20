import { z } from "zod";

const envelope = {
    eventId: z.string().uuid(),
    occurredAt: z.string().datetime()
};

const candidateRegisteredSchema = z.object({
    ...envelope,
    eventType: z.literal("candidate.registered"),
    data: z.object({
        candidateId: z.string().uuid(),
        fullName: z.string().min(1),
        email: z.string().email(),
        registeredAt: z.string().datetime()
    })
});

const paymentSucceededData = z.object({
    paymentId: z.string().uuid(),
    applicationId: z.string().uuid(),
    candidateId: z.string().uuid(),
    amount: z.number().int().positive(),
    status: z.literal("SUCCESS")
});

const paymentSucceededSchema = z.object({
    ...envelope,
    eventType: z.literal("payment.succeeded"),
    data: paymentSucceededData
});

const paymentSuccessAliasSchema = z.object({
    ...envelope,
    eventType: z.literal("payment.success"),
    data: paymentSucceededData
});

const applicationSubmittedSchema = z.object({
    ...envelope,
    eventType: z.literal("application.submitted"),
    data: z.object({
        applicationId: z.string().uuid(),
        candidateId: z.string().uuid(),
        applicationNumber: z.string().min(1),
        examShiftId: z.string().uuid(),
        submittedAt: z.string().datetime()
    })
});

const allocationCompletedSchema = z.object({
    ...envelope,
    eventType: z.literal("allocation.completed"),
    data: z.object({
        applicationId: z.string().uuid(),
        candidateId: z.string().uuid(),
        applicationNumber: z.string().min(1),
        assignedAt: z.string().datetime(),
        centreId: z.string().uuid(),
        centreCode: z.string().min(1),
        centreName: z.string().min(1),
        centreAddress: z.string().min(1),
        seatNumber: z.string().min(1),
        shift: z.object({
            id: z.string().uuid(),
            shiftCode: z.string().min(1),
            examDate: z.string().datetime(),
            startTime: z.string().min(1),
            endTime: z.string().min(1)
        })
    })
});

const admitCardGeneratedSchema = z.object({
    ...envelope,
    eventType: z.literal("admit_card.generated"),
    data: z.object({
        cardId: z.string().uuid(),
        applicationId: z.string().uuid(),
        candidateId: z.string().uuid(),
        applicationNumber: z.string().min(1),
        generatedAt: z.string().datetime()
    })
});

const resultPublishedSchema = z.object({
    ...envelope,
    eventType: z.literal("result.published"),
    data: z.object({
        publicationId: z.string().uuid(),
        examId: z.string().uuid(),
        normalisationVersion: z.number().int().positive(),
        publishedAt: z.string().datetime(),
        resultCount: z.number().int().positive()
    })
});

export const notificationEventSchema = z.union([
    candidateRegisteredSchema,
    paymentSucceededSchema,
    paymentSuccessAliasSchema,
    applicationSubmittedSchema,
    allocationCompletedSchema,
    admitCardGeneratedSchema,
    resultPublishedSchema
]);

export type NotificationEvent = z.infer<typeof notificationEventSchema>;
export type CandidateRegisteredEvent = z.infer<typeof candidateRegisteredSchema>;
export type PaymentSucceededEvent = z.infer<typeof paymentSucceededSchema>;
export type ApplicationSubmittedEvent = z.infer<typeof applicationSubmittedSchema>;
export type AllocationCompletedNotificationEvent = z.infer<
    typeof allocationCompletedSchema
>;
export type AdmitCardGeneratedEvent = z.infer<typeof admitCardGeneratedSchema>;
export type ResultPublishedEvent = z.infer<typeof resultPublishedSchema>;

export class PermanentNotificationEventError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "PermanentNotificationEventError";
    }
}

export const parseNotificationEvent = (input: unknown): NotificationEvent => {
    if (
        typeof input === "object" &&
        input !== null &&
        "eventType" in input &&
        input.eventType === "selection.published"
    ) {
        throw new PermanentNotificationEventError(
            "SELECTION_PUBLISHED_CONTRACT_UNAVAILABLE"
        );
    }
    const parsed = notificationEventSchema.safeParse(input);
    if (!parsed.success) {
        throw new PermanentNotificationEventError(
            `UNSUPPORTED_OR_INVALID_NOTIFICATION_EVENT:${parsed.error.issues[0]?.path.join(".") ?? "payload"}`
        );
    }
    return parsed.data;
};
