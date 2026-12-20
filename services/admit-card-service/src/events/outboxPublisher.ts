import prisma from "../config/database.js";
import { getRabbitChannel } from "../config/rabbitmq.js";
import { publishConfirmed } from "../utils/publishConfirmed.js";

const EVENTS_EXCHANGE = "parikshahub.events";
const BATCH_SIZE = 25;

interface OutboxRecord {
    id: string;
    eventId: string;
    eventType: string;
    routingKey: string;
    payload: unknown;
    createdAt: Date;
}

let timer: NodeJS.Timeout | undefined;
let publishing: Promise<void> | undefined;

const publishPendingBatch = async () => {
    await prisma.$transaction(async (tx) => {
        const records = await tx.$queryRaw<OutboxRecord[]>`
            SELECT "id", "eventId", "eventType", "routingKey", "payload", "createdAt"
            FROM "admit_card_outbox_events"
            WHERE "publishedAt" IS NULL
            ORDER BY "createdAt" ASC
            LIMIT ${BATCH_SIZE}
            FOR UPDATE SKIP LOCKED
        `;

        for (const record of records) {
            const event = {
                eventId: record.eventId,
                eventType: record.eventType,
                occurredAt: record.createdAt.toISOString(),
                data: record.payload
            };
            const channel = getRabbitChannel();
            await publishConfirmed(
                channel,
                EVENTS_EXCHANGE,
                record.routingKey,
                Buffer.from(JSON.stringify(event)),
                {
                    persistent: true,
                    contentType: "application/json"
                }
            );
            await tx.admitCardOutboxEvent.update({
                where: { id: record.id },
                data: { publishedAt: new Date() }
            });
        }
    }, { timeout: 30000 });
};

const poll = () => {
    if (publishing) return;
    publishing = publishPendingBatch()
        .catch((error) => {
            console.error("Admit Card outbox publishing failed:", error);
        })
        .finally(() => {
            publishing = undefined;
        });
};

export const startAdmitCardOutboxPublisher = () => {
    if (timer) return;
    poll();
    timer = setInterval(poll, 1000);
};

export const stopAdmitCardOutboxPublisher = async () => {
    if (timer) clearInterval(timer);
    timer = undefined;
    await publishing;
};
