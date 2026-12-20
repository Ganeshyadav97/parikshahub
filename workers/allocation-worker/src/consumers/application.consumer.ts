
import { getRabbitChannel } from "../config/rabbitmq.js";
import { publishConfirmed } from "../utils/publishConfirmed.js";

const QUEUE_NAME = "allocation-events";
const RETRY_EXCHANGE = "allocation.retry.v2";
const DLX_EXCHANGE = "allocation.dlx";

const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [5000, 10000, 20000];

const ALLOCATION_API =
    process.env.ALLOCATION_SERVICE_URL ||
    "http://localhost:5003/api/allocations/run";

export const startAllocationConsumer = async () => {
    const channel = getRabbitChannel();

    await channel.consume(QUEUE_NAME, async (message) => {
        if (!message) return;

        try {
            const event = JSON.parse(message.content.toString());

            console.log("Received event:", event.eventType);
            console.log("Event ID:", event.eventId);

            if (event.eventType !== "application.submitted") {
                throw new Error("UNSUPPORTED_EVENT_TYPE");
            }

            const applicationId = event.data?.applicationId;

            if (!applicationId) {
                throw new Error("APPLICATION_ID_MISSING");
            }

            const internalApiKey = process.env.ALLOCATION_INTERNAL_API_KEY;
            if (!internalApiKey) {
                throw new Error("ALLOCATION_INTERNAL_API_KEY is not configured");
            }

            console.log("Processing application:", applicationId);

            const response = await fetch(ALLOCATION_API, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${internalApiKey}`
                },
                body: JSON.stringify({})
            });

            if (!response.ok) {
                throw new Error(
                    `Allocation API failed: ${response.status}`
                );
            }

            const result = await response.json();

            console.log("Allocation completed:", result);

            channel.ack(message);

        } catch (error) {
            console.error("Allocation processing failed:", error);

            const retryValue = Number(message.properties.headers?.["x-retry-count"] ?? 0);
            const previousRetries = Number.isSafeInteger(retryValue) && retryValue >= 0
                ? retryValue
                : MAX_RETRIES;
            const nextRetry = previousRetries + 1;
            const publishExchange = nextRetry <= MAX_RETRIES
                ? RETRY_EXCHANGE
                : DLX_EXCHANGE;
            const publishRoutingKey = nextRetry <= MAX_RETRIES
                ? "application.submitted"
                : "allocation.failed";

            try {
                await publishConfirmed(
                    channel,
                    publishExchange,
                    publishRoutingKey,
                    message.content,
                    {
                        persistent: true,
                        contentType: message.properties.contentType,
                        ...(nextRetry <= MAX_RETRIES && {
                            expiration: String(RETRY_DELAYS_MS[previousRetries])
                        }),
                        headers: {
                            ...message.properties.headers,
                            "x-retry-count": Math.min(nextRetry, MAX_RETRIES),
                            ...(nextRetry > MAX_RETRIES && {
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

    console.log("Allocation consumer is waiting for events...");
};
