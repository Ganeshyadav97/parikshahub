import amqp, {
    type ChannelModel,
    type ConfirmChannel
} from "amqplib";

const EVENTS_EXCHANGE = "parikshahub.events";
const INPUT_QUEUE = "result-evaluation-events";
const RETRY_EXCHANGE = "result.retry";
const RETRY_QUEUE = "result-retry-queue";
const DEAD_LETTER_EXCHANGE = "result.dlx";
const DEAD_LETTER_QUEUE = "result-events-dlq";
const PUBLISHED_QUEUE = "result-published-events";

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

    await channel.assertQueue(INPUT_QUEUE, { durable: true });
    await channel.bindQueue(INPUT_QUEUE, EVENTS_EXCHANGE, "evaluation.completed");
    await channel.assertQueue(RETRY_QUEUE, {
        durable: true,
        arguments: { "x-dead-letter-exchange": EVENTS_EXCHANGE }
    });
    await channel.bindQueue(
        RETRY_QUEUE,
        RETRY_EXCHANGE,
        "evaluation.completed"
    );
    await channel.assertQueue(DEAD_LETTER_QUEUE, { durable: true });
    await channel.bindQueue(
        DEAD_LETTER_QUEUE,
        DEAD_LETTER_EXCHANGE,
        "result.failed"
    );
    await channel.assertQueue(PUBLISHED_QUEUE, { durable: true });
    await channel.bindQueue(
        PUBLISHED_QUEUE,
        EVENTS_EXCHANGE,
        "result.published"
    );
    await channel.prefetch(10);

    connection.on("error", (error) => {
        console.error("Result Worker RabbitMQ connection error:", error);
    });
    connection.on("close", () => {
        console.error("Result Worker RabbitMQ connection closed");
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
