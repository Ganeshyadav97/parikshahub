import amqp, {
    type ChannelModel,
    type ConfirmChannel
} from "amqplib";

export const NOTIFICATION_EVENTS_QUEUE = "notification-events";
export const NOTIFICATION_RETRY_EXCHANGE = "notification.retry";
export const NOTIFICATION_RETRY_QUEUE = "notification-retry-queue";
export const NOTIFICATION_DLX_EXCHANGE = "notification.dlx";
export const NOTIFICATION_DLX_QUEUE = "notification-events-dlq";
const EVENTS_EXCHANGE = "parikshahub.events";
const ROUTING_KEYS = [
    "candidate.registered",
    "payment.succeeded",
    "payment.success",
    "application.submitted",
    "allocation.completed",
    "admit_card.generated",
    "result.published",
    "selection.published"
];

let connection: ChannelModel | undefined;
let channel: ConfirmChannel | undefined;

export const connectRabbitMQ = async () => {
    const url = process.env.RABBITMQ_URL;
    if (!url) throw new Error("RABBITMQ_URL is not configured");

    connection = await amqp.connect(url);
    channel = await connection.createConfirmChannel();
    await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
    await channel.assertExchange(NOTIFICATION_RETRY_EXCHANGE, "topic", {
        durable: true
    });
    await channel.assertExchange(NOTIFICATION_DLX_EXCHANGE, "direct", {
        durable: true
    });

    await channel.assertQueue(NOTIFICATION_EVENTS_QUEUE, { durable: true });
    for (const routingKey of ROUTING_KEYS) {
        await channel.bindQueue(
            NOTIFICATION_EVENTS_QUEUE,
            EVENTS_EXCHANGE,
            routingKey
        );
    }

    await channel.assertQueue(NOTIFICATION_RETRY_QUEUE, {
        durable: true,
        arguments: { "x-dead-letter-exchange": EVENTS_EXCHANGE }
    });
    for (const routingKey of ROUTING_KEYS) {
        await channel.bindQueue(
            NOTIFICATION_RETRY_QUEUE,
            NOTIFICATION_RETRY_EXCHANGE,
            routingKey
        );
    }

    await channel.assertQueue(NOTIFICATION_DLX_QUEUE, { durable: true });
    await channel.bindQueue(
        NOTIFICATION_DLX_QUEUE,
        NOTIFICATION_DLX_EXCHANGE,
        "notification.failed"
    );
    await channel.prefetch(10);

    connection.on("error", (error) => {
        console.error("Notification Worker RabbitMQ connection error:", error);
    });
    connection.on("close", () => {
        console.error("Notification Worker RabbitMQ connection closed");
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
