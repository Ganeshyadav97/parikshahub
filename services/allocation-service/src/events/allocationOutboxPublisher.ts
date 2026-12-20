import prisma from "../config/database.js";
import { getRabbitChannel } from "../config/rabbitmq.js";

const EXCHANGE_NAME = "parikshahub.events";
const BATCH_SIZE = 50;

let timer: NodeJS.Timeout | undefined;
let isPublishing = false;

const publishConfirmed = (eventId: string, eventType: string, payload: unknown) =>
    new Promise<void>((resolve, reject) => {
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
                EXCHANGE_NAME,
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
                        reject(new Error(`Unroutable outbox event: ${returnReason}`));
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

const publishPendingEvents = async () => {
    if (isPublishing) return;
    isPublishing = true;
    try {
        const events = await prisma.allocationOutboxEvent.findMany({
            where: { publishedAt: null },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            take: BATCH_SIZE
        });

        for (const event of events) {
            try {
                await publishConfirmed(event.eventId, event.eventType, event.payload);
                await prisma.allocationOutboxEvent.update({
                    where: { id: event.id },
                    data: {
                        publishedAt: new Date(),
                        attempts: { increment: 1 },
                        lastError: null
                    }
                });
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                await prisma.allocationOutboxEvent.update({
                    where: { id: event.id },
                    data: {
                        attempts: { increment: 1 },
                        lastError: message
                    }
                });
                console.error(`Outbox publish failed for ${event.eventId}:`, error);
                break;
            }
        }
    } catch (error) {
        console.error("Allocation outbox polling failed:", error);
    } finally {
        isPublishing = false;
    }
};

export const startAllocationOutboxPublisher = () => {
    if (timer) return;
    void publishPendingEvents();
    timer = setInterval(() => void publishPendingEvents(), 1000);
};

export const stopAllocationOutboxPublisher = () => {
    if (timer) clearInterval(timer);
    timer = undefined;
};
