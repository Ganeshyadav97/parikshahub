import { getPendingOutboxEvents, markOutboxEventPublished, recordOutboxPublishFailure } from "@parikshahub/evaluation-service/worker-api";
import { getRabbitChannel } from "../config/rabbitmq.js";

const EVENTS_EXCHANGE = "parikshahub.events";

let timer: NodeJS.Timeout | undefined;
let isPublishing = false;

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
                if (error) {
                    reject(error);
                } else if (returnReason) {
                    reject(new Error(`Evaluation event was unroutable: ${returnReason}`));
                } else {
                    resolve();
                }
            }
        );
    } catch (error) {
        channel.removeListener("return", onReturn);
        reject(error);
    }
});

const publishPending = async () => {
    if (isPublishing) return;
    isPublishing = true;
    try {
        const events = await getPendingOutboxEvents();
        for (const event of events) {
            try {
                await publishConfirmed(event.eventId, event.eventType, event.payload);
                await markOutboxEventPublished(event.id);
            } catch (error) {
                await recordOutboxPublishFailure(event.id, error);
                console.error(`Evaluation event publish failed (${event.eventId}):`, error);
                break;
            }
        }
    } catch (error) {
        console.error("Evaluation outbox polling failed:", error);
    } finally {
        isPublishing = false;
    }
};

export const startOutboxPublisher = () => {
    if (timer) return;
    void publishPending();
    timer = setInterval(() => void publishPending(), 1000);
};

export const stopOutboxPublisher = () => {
    if (timer) clearInterval(timer);
    timer = undefined;
};
