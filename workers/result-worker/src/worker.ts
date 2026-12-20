import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import type { ConfirmChannel, ConsumeMessage } from "amqplib";
import {
    evaluationCompletedEventSchema,
    processEvaluationCompleted,
    connectResultDatabase,
    disconnectResultDatabase
} from "@parikshahub/result-service/worker-api";
import {
    closeRabbitMQ,
    connectRabbitMQ,
    getRabbitChannel
} from "./config/rabbitmq.js";
import { startResultPublishers, stopResultPublishers } from "./events/outboxPublisher.js";

dotenv.config({
    path: fileURLToPath(new URL("../../../services/result-service/.env", import.meta.url))
});

const RETRY_EXCHANGE = "result.retry";
const DEAD_LETTER_EXCHANGE = "result.dlx";
const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [5000, 15000, 30000];

const publishFailure = async (
    channel: ConfirmChannel,
    message: ConsumeMessage,
    error: unknown
) => {
    const retryValue = Number(message.properties.headers?.["x-retry-count"] ?? 0);
    const retries = Number.isSafeInteger(retryValue) && retryValue >= 0
        ? retryValue
        : MAX_RETRIES;
    const willRetry = retries < MAX_RETRIES;
    const nextRetry = retries + (willRetry ? 1 : 0);
    const exchange = willRetry ? RETRY_EXCHANGE : DEAD_LETTER_EXCHANGE;
    const routingKey = willRetry ? "evaluation.completed" : "result.failed";
    await new Promise<void>((resolve, reject) => {
        channel.publish(
            exchange,
            routingKey,
            message.content,
            {
                persistent: true,
                contentType: message.properties.contentType,
                ...(willRetry && {
                    expiration: String(RETRY_DELAYS_MS[retries])
                }),
                headers: {
                    ...message.properties.headers,
                    "x-retry-count": nextRetry,
                    ...(!willRetry && {
                        "failure-reason": String(error).slice(0, 1000)
                    })
                }
            },
            (publishError) => publishError ? reject(publishError) : resolve()
        );
    });
};

const processMessage = async (
    channel: ConfirmChannel,
    message: ConsumeMessage
) => {
    try {
        const decoded: unknown = JSON.parse(message.content.toString());
        const event = evaluationCompletedEventSchema.parse(decoded);
        await processEvaluationCompleted(event);
        channel.ack(message);
    } catch (error) {
        console.error("Evaluation event processing failed:", error);
        try {
            await publishFailure(channel, message, error);
            channel.ack(message);
        } catch (publishError) {
            console.error(
                "Result retry/DLQ publish failed; requeueing original event:",
                publishError
            );
            channel.nack(message, false, true);
        }
    }
};

const startWorker = async () => {
    const missing = ["DATABASE_URL", "RABBITMQ_URL"].filter(
        (name) => !process.env[name]
    );
    if (missing.length > 0) {
        throw new Error(`Missing Result Worker configuration: ${missing.join(", ")}`);
    }
    await connectResultDatabase();
    await connectRabbitMQ();
    const channel = getRabbitChannel();
    const { consumerTag } = await channel.consume(
        "result-evaluation-events",
        (message) => {
            if (message) void processMessage(channel, message);
        },
        { noAck: false }
    );
    startResultPublishers();
    console.log("Result Worker is consuming evaluation.completed events");

    const shutdown = async () => {
        stopResultPublishers();
        await channel.cancel(consumerTag);
        await closeRabbitMQ();
        await disconnectResultDatabase();
    };
    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
};

startWorker().catch(async (error: unknown) => {
    console.error("Result Worker startup failed:", error);
    await closeRabbitMQ();
    await disconnectResultDatabase();
    process.exitCode = 1;
});
