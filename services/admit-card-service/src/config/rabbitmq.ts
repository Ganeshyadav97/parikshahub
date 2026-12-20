import amqp, { type ChannelModel, type ConfirmChannel } from "amqplib";

const EVENTS_EXCHANGE = "parikshahub.events";
const QUEUE_NAME = "admit-card-events";
const RETRY_EXCHANGE = "admit-card.retry";
const RETRY_QUEUE = "admit-card-retry-queue";
const DEAD_LETTER_EXCHANGE = "admit-card.dlx";
const DEAD_LETTER_QUEUE = "admit-card-dlq";
const ROUTING_KEYS = ["allocation.completed", "allocation.revoked"];

let connection: ChannelModel | undefined;
let channel: ConfirmChannel | undefined;

export const connectRabbitMQ = async () => {
    const url = process.env.RABBITMQ_URL;
    if (!url) throw new Error("RABBITMQ_URL is not configured");

    connection = await amqp.connect(url);
    channel = await connection.createConfirmChannel();
    await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
    await channel.assertExchange(RETRY_EXCHANGE, "topic", { durable: true });
    await channel.assertExchange(DEAD_LETTER_EXCHANGE, "direct", { durable: true });

    await channel.assertQueue(QUEUE_NAME, { durable: true });
    for (const routingKey of ROUTING_KEYS) {
        await channel.bindQueue(QUEUE_NAME, EVENTS_EXCHANGE, routingKey);
    }

    await channel.assertQueue(RETRY_QUEUE, {
        durable: true,
        arguments: { "x-dead-letter-exchange": EVENTS_EXCHANGE }
    });
    for (const routingKey of ROUTING_KEYS) {
        await channel.bindQueue(RETRY_QUEUE, RETRY_EXCHANGE, routingKey);
    }

    await channel.assertQueue(DEAD_LETTER_QUEUE, { durable: true });
    await channel.bindQueue(
        DEAD_LETTER_QUEUE,
        DEAD_LETTER_EXCHANGE,
        "admit-card.failed"
    );
    await channel.prefetch(1);

    connection.on("error", (error) => {
        console.error("Admit Card RabbitMQ connection error:", error);
    });
    connection.on("close", () => {
        console.error("Admit Card RabbitMQ connection closed");
    });
};

export const getRabbitChannel = () => {
    if (!channel) throw new Error("RabbitMQ channel is not initialized");
    return channel;
};

export const closeRabbitMQ = async () => {
    const activeChannel = channel;
    const activeConnection = connection;
    channel = undefined;
    connection = undefined;
    if (activeChannel) await activeChannel.close();
    if (activeConnection) await activeConnection.close();
};
