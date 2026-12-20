
import amqp, { type ChannelModel, type ConfirmChannel } from "amqplib";

let connection: ChannelModel | null = null;
let channel: ConfirmChannel | null = null;

const EXCHANGE_NAME = "parikshahub.events";
const QUEUE_NAME = "allocation-events";
const ELIGIBILITY_QUEUE_NAME = "allocation-eligibility-events";
const ELIGIBILITY_RETRY_QUEUE = "allocation-eligibility-retry";
const ELIGIBILITY_RETRY_EXCHANGE = "allocation.eligibility.retry";
const ELIGIBILITY_ROUTING_KEYS = [
    "payment.succeeded",
    "payment.failed",
    "payment.refunded",
    "fee_waiver.approved",
    "fee_waiver.rejected"
];

const RETRY_QUEUE = "allocation-retry-v2-queue";
const RETRY_EXCHANGE = "allocation.retry.v2";
const DLQ_QUEUE = "allocation-dlq";
const DLX_EXCHANGE = "allocation.dlx";

export const connectRabbitMQ = async () => {
    try {
        const rabbitUrl = process.env.RABBITMQ_URL;
        if (!rabbitUrl) throw new Error("RABBITMQ_URL is not configured");
        connection = await amqp.connect(rabbitUrl);

        channel = await connection.createConfirmChannel();

        // Main exchange
        await channel.assertExchange(EXCHANGE_NAME, "topic", {
            durable: true
        });

        // Dead-letter exchange
        await channel.assertExchange(DLX_EXCHANGE, "direct", {
            durable: true
        });

        // Main queue
        await channel.assertQueue(QUEUE_NAME, {
            durable: true
        });

        await channel.bindQueue(
            QUEUE_NAME,
            EXCHANGE_NAME,
            "application.submitted"
        );

        await channel.assertQueue(ELIGIBILITY_QUEUE_NAME, { durable: true });
        for (const routingKey of ELIGIBILITY_ROUTING_KEYS) {
            await channel.bindQueue(
                ELIGIBILITY_QUEUE_NAME,
                EXCHANGE_NAME,
                routingKey
            );
        }

        await channel.assertExchange(ELIGIBILITY_RETRY_EXCHANGE, "topic", {
            durable: true
        });
        await channel.assertQueue(ELIGIBILITY_RETRY_QUEUE, {
            durable: true,
            arguments: {
                "x-dead-letter-exchange": EXCHANGE_NAME
            }
        });
        for (const routingKey of ELIGIBILITY_ROUTING_KEYS) {
            await channel.bindQueue(
                ELIGIBILITY_RETRY_QUEUE,
                ELIGIBILITY_RETRY_EXCHANGE,
                routingKey
            );
        }

        await channel.assertExchange(RETRY_EXCHANGE, "topic", {
            durable: true
        });
        await channel.assertQueue(RETRY_QUEUE, {
            durable: true,
            arguments: {
                "x-dead-letter-exchange": EXCHANGE_NAME
            }
        });
        await channel.bindQueue(
            RETRY_QUEUE,
            RETRY_EXCHANGE,
            "application.submitted"
        );

        // Dead-letter queue
        await channel.assertQueue(DLQ_QUEUE, {
            durable: true
        });

        await channel.bindQueue(
            DLQ_QUEUE,
            DLX_EXCHANGE,
            "allocation.failed"
        );

        await channel.prefetch(1);

        console.log("Allocation Worker connected to RabbitMQ");
        console.log(`Listening to queue: ${QUEUE_NAME}`);
        console.log(`Listening to queue: ${ELIGIBILITY_QUEUE_NAME}`);
        console.log("Retry queue configured");
        console.log("Dead-letter queue configured");

        return channel;

    } catch (error) {
        console.error("RabbitMQ connection failed:", error);
        throw error;
    }
};

export const getRabbitChannel = (): ConfirmChannel => {
    if (!channel) {
        throw new Error("RabbitMQ channel not initialized");
    }

    return channel;
};

export const closeRabbitMQ = async () => {
    const activeChannel = channel;
    const activeConnection = connection;
    channel = null;
    connection = null;
    if (activeChannel) await activeChannel.close();
    if (activeConnection) await activeConnection.close();
};
