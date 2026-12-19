import amqp from "amqplib";

let connection: Awaited<ReturnType<typeof amqp.connect>> | null = null;
let channel: Awaited<ReturnType<typeof amqp.connect>> extends infer C
    ? any
    : never;

export const connectRabbitMQ = async () => {
    try {
        connection = await amqp.connect(
            process.env.RABBITMQ_URL || "amqp://pariksha:pariksha_dev@localhost:5672"
        );

        channel = await connection.createChannel();

        await channel.assertExchange(
            "parikshahub.events",
            "topic",
            { durable: true }
        );

        console.log("RabbitMQ connected successfully");

        connection.on("error", (error) => {
            console.error("RabbitMQ connection error:", error);
        });

        connection.on("close", () => {
            console.error("RabbitMQ connection closed");
        });

        return channel;
    } catch (error) {
        console.error("RabbitMQ connection failed:", error);
        throw error;
    }
};

export const getRabbitChannel = () => {
    if (!channel) {
        throw new Error("RabbitMQ channel is not initialized");
    }

    return channel;
};