import amqp, { type ChannelModel, type ConfirmChannel } from "amqplib";

let connection: ChannelModel | null = null;
let channel: ConfirmChannel | null = null;

const EXCHANGE_NAME = "parikshahub.events";

export const connectRabbitMQ = async () => {
    const url = process.env.RABBITMQ_URL;

    if (!url) {
        throw new Error("RABBITMQ_URL is not configured");
    }

    connection = await amqp.connect(url);
    channel = await connection.createConfirmChannel();

    await channel.assertExchange(EXCHANGE_NAME, "topic", {
        durable: true
    });

    console.log("Allocation Service connected to RabbitMQ");

    connection.on("error", (error) => {
        console.error("RabbitMQ connection error:", error);
    });

    connection.on("close", () => {
        console.error("RabbitMQ connection closed");
    });
};

export const getRabbitChannel = (): ConfirmChannel => {
    if (!channel) {
        throw new Error("RabbitMQ channel is not initialized");
    }

    return channel;
};