import amqp, {
    type ChannelModel,
    type ConfirmChannel,
    type ConsumeMessage
} from "amqplib";
import prisma from "../config/database.js";

const EXCHANGE_NAME = "parikshahub.events";
const BATCH_SIZE = 25;
const POLL_INTERVAL_MS = 1000;

interface OutboxRecord {
    id: string;
    eventType: string;
    routingKey: string;
    payload: unknown;
    createdAt: Date;
}

let connection: ChannelModel | null = null;
let channel: ConfirmChannel | null = null;
let pollTimer: NodeJS.Timeout | null = null;
let publishing = false;
const returnedMessageIds = new Set<string>();

const connect = async () => {
    if (channel) return channel;
    const url = process.env.RABBITMQ_URL;
    if (!url) throw new Error("RABBITMQ_URL is not configured");

    const newConnection = await amqp.connect(url);
    const newChannel = await newConnection.createConfirmChannel();
    await newChannel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });
    newChannel.on("return", (message: ConsumeMessage) => {
        const messageId = message.properties.messageId;
        if (messageId) returnedMessageIds.add(messageId);
        console.error("Outbox event was not routed:", messageId);
    });
    newConnection.on("error", (error) => {
        console.error("Payment RabbitMQ connection error:", error);
    });
    newConnection.on("close", () => {
        if (connection === newConnection) {
            connection = null;
            channel = null;
        }
        console.error("Payment RabbitMQ connection closed");
    });

    connection = newConnection;
    channel = newChannel;
    return newChannel;
};

const publishConfirmed = async (record: OutboxRecord) => {
    const activeChannel = await connect();
    const event = {
        eventId: record.id,
        eventType: record.eventType,
        occurredAt: record.createdAt.toISOString(),
        data: record.payload
    };

    await new Promise<void>((resolve, reject) => {
        activeChannel.publish(
            EXCHANGE_NAME,
            record.routingKey,
            Buffer.from(JSON.stringify(event)),
            {
                persistent: true,
                mandatory: true,
                contentType: "application/json",
                messageId: record.id
            },
            (error) => error ? reject(error) : resolve()
        );
    });

    if (returnedMessageIds.delete(record.id)) {
        throw new Error(`OUTBOX_EVENT_UNROUTABLE:${record.id}`);
    }
};

const publishPendingBatch = async () => {
    await prisma.$transaction(async (tx) => {
        const records = await tx.$queryRaw<OutboxRecord[]>`
            SELECT "id", "eventType", "routingKey", "payload", "createdAt"
            FROM "payment_outbox"
            WHERE "publishedAt" IS NULL
            ORDER BY "createdAt" ASC
            LIMIT ${BATCH_SIZE}
            FOR UPDATE SKIP LOCKED
        `;

        for (const record of records) {
            await publishConfirmed(record);
            await tx.outboxEvent.update({
                where: { id: record.id },
                data: { publishedAt: new Date() }
            });
        }
    }, { timeout: 30000 });
};

const pollOutbox = async () => {
    if (publishing) return;
    publishing = true;
    try {
        await publishPendingBatch();
    } catch (error) {
        console.error("Payment outbox publishing failed:", error);
    } finally {
        publishing = false;
    }
};

export const startOutboxPublisher = () => {
    if (pollTimer) return;
    pollTimer = setInterval(() => {
        void pollOutbox();
    }, POLL_INTERVAL_MS);
    void pollOutbox();
};

export const stopOutboxPublisher = async () => {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
    }
    if (channel) {
        const activeChannel = channel;
        channel = null;
        await activeChannel.close();
    }
    if (connection) {
        const activeConnection = connection;
        connection = null;
        await activeConnection.close();
    }
};
