import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import amqp from "amqplib";

dotenv.config({
    path: fileURLToPath(new URL("../../../services/candidate-service/.env", import.meta.url))
});

const RABBITMQ_URL =
    process.env.RABBITMQ_URL ||
    "amqp://pariksha:pariksha_dev@localhost:5672";

const QUEUE_NAME = "candidate-events";

async function startConsumer() {
    try {
        const connection = await amqp.connect(RABBITMQ_URL);
        const channel = await connection.createChannel();

        await channel.assertQueue(QUEUE_NAME, {
            durable: true
        });

        await channel.prefetch(1);

        console.log("Candidate Event Worker connected to RabbitMQ");
        console.log(`Waiting for messages from ${QUEUE_NAME}...`);

        await channel.consume(QUEUE_NAME, async (message) => {
            if (!message) return;

            try {
                const event = JSON.parse(message.content.toString());

                console.log("Received event:", event.eventType);
                console.log("Event ID:", event.eventId);
                console.log("Candidate ID:", event.data.candidateId);
                console.log("Candidate Name:", event.data.fullName);

                // Acknowledge successful processing
                channel.ack(message);

            } catch (error) {
                console.error("Event processing failed:", error);

                // Reject the message without requeueing.
                // We'll implement a Dead Letter Queue for failures later.
                channel.nack(message, false, false);
            }
        });

        connection.on("error", (error) => {
            console.error("RabbitMQ connection error:", error);
        });

        connection.on("close", () => {
            console.error("RabbitMQ connection closed");
        });

    } catch (error) {
        console.error("Consumer startup failed:", error);
        process.exit(1);
    }
}

startConsumer();