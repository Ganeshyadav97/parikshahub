import {
    getPendingOutboxEvents,
    markOutboxEventPublished,
    publishScheduledResults,
    recordOutboxPublishFailure
} from "@parikshahub/result-service/worker-api";
import { getRabbitChannel } from "../config/rabbitmq.js";

const EVENTS_EXCHANGE = "parikshahub.events";

let outboxTimer: NodeJS.Timeout | undefined;
let publicationTimer: NodeJS.Timeout | undefined;
let isPublishingOutbox = false;
let isPublishingResults = false;

const publishConfirmed = (
    eventId: string,
    eventType: string,
    payload: unknown
) => new Promise<void>((resolve, reject) => {
    const channel = getRabbitChannel();
    let returnReason: string | undefined;
    const onReturn = (message: {
        properties: { messageId?: string };
        fields: { replyText: string };
    }) => {
        if (message.properties.messageId === eventId) {
            returnReason = message.fields.replyText;
        }
    };

    channel.on("return", onReturn);
    try {
        channel.publish(
            EVENTS_EXCHANGE,
            eventType,
            Buffer.from(JSON.stringify(payload)),
            {
                persistent: true,
                contentType: "application/json",
                mandatory: true,
                messageId: eventId
            },
            (error) => {
                channel.removeListener("return", onReturn);
                if (error) reject(error);
                else if (returnReason) {
                    reject(new Error(`Result event was unroutable: ${returnReason}`));
                } else resolve();
            }
        );
    } catch (error) {
        channel.removeListener("return", onReturn);
        reject(error);
    }
});

const publishPendingOutbox = async () => {
    if (isPublishingOutbox) return;
    isPublishingOutbox = true;
    try {
        const events = await getPendingOutboxEvents();
        for (const event of events) {
            try {
                await publishConfirmed(event.eventId, event.eventType, event.payload);
                await markOutboxEventPublished(event.id);
            } catch (error) {
                await recordOutboxPublishFailure(event.id, error);
                console.error(`Result event publish failed (${event.eventId}):`, error);
                break;
            }
        }
    } catch (error) {
        console.error("Result outbox polling failed:", error);
    } finally {
        isPublishingOutbox = false;
    }
};

const publishScheduled = async () => {
    if (isPublishingResults) return;
    isPublishingResults = true;
    try {
        const outcomes = await publishScheduledResults();
        for (const outcome of outcomes) {
            if (outcome.result.status === "PUBLISHED") {
                console.log(
                    `Result publication completed (${outcome.publicationId}):`,
                    outcome.result.resultCount
                );
            }
        }
    } catch (error) {
        console.error("Scheduled result publication failed:", error);
    } finally {
        isPublishingResults = false;
    }
};

export const startResultPublishers = () => {
    if (outboxTimer || publicationTimer) return;
    void publishPendingOutbox();
    void publishScheduled();
    outboxTimer = setInterval(() => void publishPendingOutbox(), 1000);
    publicationTimer = setInterval(() => void publishScheduled(), 2000);
};

export const stopResultPublishers = () => {
    if (outboxTimer) clearInterval(outboxTimer);
    if (publicationTimer) clearInterval(publicationTimer);
    outboxTimer = undefined;
    publicationTimer = undefined;
};
