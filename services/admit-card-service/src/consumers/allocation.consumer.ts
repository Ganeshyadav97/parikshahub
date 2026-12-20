import { z } from "zod";
import type { ConfirmChannel, ConsumeMessage } from "amqplib";
import { getRabbitChannel } from "../config/rabbitmq.js";
import {
    processAllocationCompleted,
    processAllocationRevoked
} from "../services/admitCard.service.js";
import { publishConfirmed } from "../utils/publishConfirmed.js";

const EVENTS_EXCHANGE = "parikshahub.events";
const RETRY_EXCHANGE = "admit-card.retry";
const DEAD_LETTER_EXCHANGE = "admit-card.dlx";
const QUEUE_NAME = "admit-card-events";
const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [5000, 10000, 20000];

const completedEventSchema = z.object({
    eventId: z.string().uuid(),
    eventType: z.literal("allocation.completed"),
    occurredAt: z.string().datetime(),
    data: z.object({
        applicationId: z.string().uuid(),
        candidateId: z.string().uuid(),
        applicationNumber: z.string().min(1),
        assignedAt: z.string().datetime(),
        centreId: z.string().uuid(),
        centreCode: z.string().min(1),
        centreName: z.string().min(1),
        centreAddress: z.string().min(5),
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

const revokedEventSchema = z.object({
    eventId: z.string().uuid(),
    eventType: z.literal("allocation.revoked"),
    occurredAt: z.string().datetime(),
    data: z.object({
        applicationId: z.string().uuid(),
        candidateId: z.string().uuid(),
        reason: z.string().min(1),
        revokedAt: z.string().datetime()
    })
});

const publishFailure = async (
    channel: ConfirmChannel,
    message: ConsumeMessage,
    error: unknown,
    shouldRetry: boolean,
    routingKey: string
) => {
    const retryValue = Number(message.properties.headers?.["x-retry-count"] ?? 0);
    const retries = Number.isSafeInteger(retryValue) && retryValue >= 0
        ? retryValue
        : MAX_RETRIES;
    const willRetry = shouldRetry && retries < MAX_RETRIES;
    const destination = willRetry ? RETRY_EXCHANGE : DEAD_LETTER_EXCHANGE;
    const destinationRoutingKey = willRetry ? routingKey : "admit-card.failed";

    await publishConfirmed(
        channel,
        destination,
        destinationRoutingKey,
        message.content,
        {
            persistent: true,
            contentType: message.properties.contentType,
            ...(willRetry && {
                expiration: String(RETRY_DELAYS_MS[retries])
            }),
            headers: {
                ...message.properties.headers,
                "x-retry-count": Math.min(retries + (willRetry ? 1 : 0), MAX_RETRIES),
                ...(!willRetry && { "failure-reason": String(error) })
            }
        }
    );
};

export const startAllocationConsumer = async () => {
    const channel = getRabbitChannel();
    await channel.consume(QUEUE_NAME, async (message) => {
        if (!message) return;

        try {
            const raw: unknown = JSON.parse(message.content.toString());
            if (message.fields.routingKey === "allocation.completed") {
                const event = completedEventSchema.parse(raw);
                await processAllocationCompleted(event);
            } else if (message.fields.routingKey === "allocation.revoked") {
                const event = revokedEventSchema.parse(raw);
                await processAllocationRevoked(event);
            } else {
                throw new Error("UNSUPPORTED_ALLOCATION_EVENT");
            }
            channel.ack(message);
        } catch (error) {
            console.error("Allocation event processing failed:", error);
            const canRetry =
                message.fields.routingKey === "allocation.completed" ||
                message.fields.routingKey === "allocation.revoked";
            try {
                await publishFailure(
                    channel,
                    message,
                    error,
                    canRetry,
                    canRetry ? message.fields.routingKey : "allocation.failed"
                );
                channel.ack(message);
            } catch (publishError) {
                console.error(
                    "Admit Card retry/DLQ publish failed; requeueing original event:",
                    publishError
                );
                channel.nack(message, false, true);
            }
        }
    });
};
