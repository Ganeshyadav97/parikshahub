import amqp, { type ChannelModel, type ConfirmChannel } from "amqplib";

const EVENTS_EXCHANGE = "parikshahub.events";
const COMPLETED_QUEUE = "evaluation-completed-events";

let connection: ChannelModel | undefined;
let channel: ConfirmChannel | undefined;

export const connectRabbitMQ = async () => {
    const url = process.env.RABBITMQ_URL;
    if (!url) throw new Error("RABBITMQ_URL is not configured");

    connection = await amqp.connect(url);
    channel = await connection.createConfirmChannel();
    await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
    await channel.assertQueue(COMPLETED_QUEUE, { durable: true });
    await channel.bindQueue(
        COMPLETED_QUEUE,
        EVENTS_EXCHANGE,
        "evaluation.completed"
    );

    connection.on("error", (error) => {
        console.error("Evaluation Worker RabbitMQ connection error:", error);
    });
    connection.on("close", () => {
        console.error("Evaluation Worker RabbitMQ connection closed");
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
