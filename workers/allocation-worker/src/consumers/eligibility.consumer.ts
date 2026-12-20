import { getRabbitChannel } from "../config/rabbitmq.js";
import { publishConfirmed } from "../utils/publishConfirmed.js";

const QUEUE_NAME = "allocation-eligibility-events";
const RETRY_EXCHANGE = "allocation.eligibility.retry";
const DLQ_EXCHANGE = "allocation.dlx";
const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [5000, 10000, 20000];
const ELIGIBILITY_EVENTS = new Set([
    "payment.succeeded",
    "payment.failed",
    "payment.refunded",
    "fee_waiver.approved",
    "fee_waiver.rejected"
]);

const ELIGIBILITY_API =
    process.env.ALLOCATION_ELIGIBILITY_URL ??
    "http://localhost:5003/api/allocations/eligibility";

interface EligibilityEvent {
    eventId: string;
    eventType: string;
    occurredAt: string;
    data: {
        applicationId: string;
        candidateId: string;
    };
}

const parseEvent = (content: Buffer): EligibilityEvent => {
    const parsed: unknown = JSON.parse(content.toString());
    if (
        typeof parsed !== "object" ||
        parsed === null ||
        !("eventId" in parsed) ||
        !("eventType" in parsed) ||
        !("occurredAt" in parsed) ||
        !("data" in parsed)
    ) {
        throw new Error("INVALID_ELIGIBILITY_EVENT");
    }

    const event = parsed as {
        eventId?: unknown;
        eventType?: unknown;
        occurredAt?: unknown;
        data?: unknown;
    };
    if (
        typeof event.eventId !== "string" ||
        typeof event.eventType !== "string" ||
        typeof event.occurredAt !== "string" ||
        !ELIGIBILITY_EVENTS.has(event.eventType) ||
        typeof event.data !== "object" ||
        event.data === null ||
        !("applicationId" in event.data) ||
        !("candidateId" in event.data) ||
        typeof event.data.applicationId !== "string" ||
        typeof event.data.candidateId !== "string"
    ) {
        throw new Error("INVALID_ELIGIBILITY_EVENT");
    }

    return {
        eventId: event.eventId,
        eventType: event.eventType,
        occurredAt: event.occurredAt,
        data: {
            applicationId: event.data.applicationId,
            candidateId: event.data.candidateId
        }
    };
};

export const startEligibilityConsumer = async () => {
    const channel = getRabbitChannel();

    await channel.consume(QUEUE_NAME, async (message) => {
        if (!message) return;

        let event: EligibilityEvent | undefined;
        try {
            event = parseEvent(message.content);
            if (message.fields.routingKey !== event.eventType) {
                throw new Error("ELIGIBILITY_ROUTING_KEY_MISMATCH");
            }

            const apiKey = process.env.ALLOCATION_INTERNAL_API_KEY;
            if (!apiKey) throw new Error("ALLOCATION_INTERNAL_API_KEY is not configured");

            const response = await fetch(ELIGIBILITY_API, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    eventId: event.eventId,
                    eventType: event.eventType,
                    occurredAt: event.occurredAt,
                    applicationId: event.data.applicationId,
                    candidateId: event.data.candidateId
                })
            });
            if (!response.ok) {
                throw new Error(`Eligibility API failed: ${response.status}`);
            }

            console.log("Eligibility event processed:", event.eventId, event.eventType);
            channel.ack(message);
        } catch (error) {
            console.error(
                "Payment eligibility event processing failed:",
                event?.eventId ?? "invalid-event",
                error
            );
            const retryValue = Number(message.properties.headers?.["x-retry-count"] ?? 0);
            const retries = Number.isSafeInteger(retryValue) && retryValue >= 0
                ? retryValue
                : MAX_RETRIES;
            const shouldRetry = retries < MAX_RETRIES && event !== undefined;
            try {
                await publishConfirmed(
                    channel,
                    shouldRetry ? RETRY_EXCHANGE : DLQ_EXCHANGE,
                    shouldRetry ? event?.eventType ?? "allocation.failed" : "allocation.failed",
                    message.content,
                    {
                        persistent: true,
                        ...(shouldRetry && {
                            expiration: String(RETRY_DELAYS_MS[retries])
                        }),
                        contentType: message.properties.contentType,
                        headers: {
                            ...message.properties.headers,
                            "x-retry-count": Math.min(retries + (shouldRetry ? 1 : 0), MAX_RETRIES),
                            ...(!shouldRetry && {
                                "failure-reason": String(error)
                            })
                        }
                    }
                );
                channel.ack(message);
            } catch (publishError) {
                console.error("Retry/dead-letter publish failed; requeueing original event:", publishError);
                channel.nack(message, false, true);
            }
        }
    });

    console.log("Payment eligibility consumer is waiting for events...");
};
