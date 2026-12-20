import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Queue, Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import type { ConfirmChannel, ConsumeMessage } from "amqplib";
import {
    connectNotificationDatabase,
    createDeliveryProviders,
    deliverNotification,
    disconnectNotificationDatabase,
    getNotificationEventDisposition,
    getNotificationForDelivery,
    getPendingDeadLetterNotifications,
    getPendingNotificationIds,
    markNotificationDeadLetterEnqueued,
    markNotificationQueued,
    parseNotificationEvent,
    persistNotificationsForEvent,
    releaseNotificationForRecovery,
    resetNotificationRecoveryState,
    PermanentNotificationEventError,
    type NotificationEvent
} from "@parikshahub/notification-service/worker-api";
import { closeRabbitMQ, connectRabbitMQ, getRabbitChannel, NOTIFICATION_DLX_EXCHANGE, NOTIFICATION_EVENTS_QUEUE, NOTIFICATION_RETRY_EXCHANGE } from "./config/rabbitmq.js";
import { resolveNotificationRecipients } from "./recipientResolver.js";
import {
    getEventFailureDisposition,
    getEventRetryDelayMs
} from "./retryPolicy.js";

dotenv.config({
    path: fileURLToPath(new URL("../../../services/notification-service/.env", import.meta.url))
});

const integerSetting = (name: string, defaultValue: number, min: number, max: number) => {
    const raw = process.env[name];
    if (raw === undefined || raw === "") return defaultValue;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
        throw new Error(`${name} must be an integer between ${min} and ${max}`);
    }
    return parsed;
};

const required = (name: string) => {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not configured`);
    return value;
};

const retryAttempts = integerSetting("NOTIFICATION_MAX_ATTEMPTS", 5, 1, 20);
const eventRetryAttempts = integerSetting(
    "NOTIFICATION_EVENT_MAX_RETRIES",
    3,
    0,
    10
);
const eventRetryBaseDelay = integerSetting(
    "NOTIFICATION_EVENT_RETRY_BASE_DELAY_MS",
    5000,
    100,
    300000
);
const eventRetryMaxDelay = integerSetting(
    "NOTIFICATION_EVENT_RETRY_MAX_DELAY_MS",
    300000,
    100,
    3600000
);
const deliveryRetryBaseDelay = integerSetting(
    "NOTIFICATION_DELIVERY_RETRY_BASE_DELAY_MS",
    1000,
    100,
    300000
);
const concurrency = integerSetting(
    "NOTIFICATION_WORKER_CONCURRENCY",
    5,
    1,
    50
);
if (eventRetryMaxDelay < eventRetryBaseDelay) {
    throw new Error(
        "NOTIFICATION_EVENT_RETRY_MAX_DELAY_MS must be greater than or equal to NOTIFICATION_EVENT_RETRY_BASE_DELAY_MS"
    );
}
const links = { candidatePortalUrl: required("CANDIDATE_PORTAL_URL") };
new URL(links.candidatePortalUrl);

const redis = new Redis(required("REDIS_URL"), {
    maxRetriesPerRequest: null
});
const deliveryQueue = new Queue("notification-delivery", {
    connection: redis,
    defaultJobOptions: {
        attempts: retryAttempts,
        backoff: { type: "exponential", delay: deliveryRetryBaseDelay },
        removeOnComplete: 1000,
        removeOnFail: true
    }
});
const deadLetterQueue = new Queue("notification-delivery-dlq", {
    connection: redis,
    defaultJobOptions: {
        removeOnComplete: false,
        removeOnFail: true
    }
});
const providers = createDeliveryProviders();

let rabbitChannel: ConfirmChannel | undefined;
let consumerTag: string | undefined;
let closing = false;
let dispatching = false;
let deadLettering = false;
let dispatchTimer: NodeJS.Timeout | undefined;
let deadLetterTimer: NodeJS.Timeout | undefined;
let deliveryWorker: Worker | undefined;

const publishConfirmed = (
    channel: ConfirmChannel,
    exchange: string,
    routingKey: string,
    content: Buffer,
    options: Parameters<ConfirmChannel["publish"]>[3]
) => new Promise<void>((resolve, reject) => {
    channel.publish(exchange, routingKey, content, options, (error) => {
        if (error) reject(error);
        else resolve();
    });
});

const eventIdFromMessage = (content: Buffer) => {
    try {
        const input: unknown = JSON.parse(content.toString("utf8"));
        return typeof input === "object" &&
            input !== null &&
            "eventId" in input &&
            typeof input.eventId === "string"
            ? input.eventId
            : randomUUID();
    } catch {
        return randomUUID();
    }
};

const sendEventToDeadLetter = async (
    channel: ConfirmChannel,
    message: ConsumeMessage,
    error: unknown
) => {
    const detail = error instanceof Error ? error.message : String(error);
    const deadLetter = Buffer.from(JSON.stringify({
        deadLetterId: randomUUID(),
        eventId: eventIdFromMessage(message.content),
        routingKey: message.fields.routingKey,
        failedAt: new Date().toISOString(),
        error: detail.slice(0, 1000),
        payload: message.content.toString("utf8")
    }));
    await publishConfirmed(
        channel,
        NOTIFICATION_DLX_EXCHANGE,
        "notification.failed",
        deadLetter,
        { persistent: true, contentType: "application/json" }
    );
    channel.ack(message);
    console.error("Notification event moved to DLQ", {
        routingKey: message.fields.routingKey,
        error: detail
    });
};

const handleEvent = async (
    channel: ConfirmChannel,
    message: ConsumeMessage
) => {
    let event: NotificationEvent;
    try {
        let decoded: unknown;
        try {
            decoded = JSON.parse(message.content.toString("utf8")) as unknown;
        } catch {
            throw new PermanentNotificationEventError("INVALID_JSON_PAYLOAD");
        }
        event = parseNotificationEvent(decoded);

        const disposition = await getNotificationEventDisposition(event);
        if (disposition === "DUPLICATE") {
            channel.ack(message);
            return;
        }
        if (disposition === "CONFLICT") {
            throw new PermanentNotificationEventError(
                "NOTIFICATION_EVENT_ID_CONFLICT"
            );
        }

        const resolved = await resolveNotificationRecipients(event);
        await persistNotificationsForEvent(
            event,
            resolved.contacts,
            links,
            resolved.resultApplications
        );
        channel.ack(message);
    } catch (error) {
        const permanentlyInvalid =
            error instanceof PermanentNotificationEventError ||
            (error instanceof Error &&
                error.message === "NOTIFICATION_EVENT_ID_CONFLICT");
        const retryHeader =
            message.properties.headers?.["x-notification-retry-count"];
        const parsedRetryCount = Number(retryHeader ?? 0);
        const retryCount = Number.isInteger(parsedRetryCount) &&
            parsedRetryCount >= 0
            ? parsedRetryCount
            : 0;
        if (
            getEventFailureDisposition(
                permanentlyInvalid,
                retryCount,
                eventRetryAttempts
            ) === "DEAD_LETTER"
        ) {
            try {
                await sendEventToDeadLetter(channel, message, error);
            } catch (publishError) {
                console.error("Failed to publish notification event DLQ record", publishError);
                channel.nack(message, false, true);
            }
            return;
        }

        const delay = getEventRetryDelayMs(
            retryCount,
            eventRetryBaseDelay,
            eventRetryMaxDelay
        );
        try {
            await publishConfirmed(
                channel,
                NOTIFICATION_RETRY_EXCHANGE,
                message.fields.routingKey,
                message.content,
                {
                    persistent: true,
                    contentType: message.properties.contentType,
                    contentEncoding: message.properties.contentEncoding,
                    correlationId: message.properties.correlationId,
                    messageId: message.properties.messageId,
                    headers: {
                        ...message.properties.headers,
                        "x-notification-retry-count": retryCount + 1
                    },
                    expiration: String(delay)
                }
            );
            channel.ack(message);
            console.error("Notification event queued for retry", {
                routingKey: message.fields.routingKey,
                retry: retryCount + 1,
                error: error instanceof Error ? error.message : String(error)
            });
        } catch (publishError) {
            console.error("Failed to publish notification event retry", publishError);
            channel.nack(message, false, true);
        }
    }
};

const dispatchPendingNotifications = async () => {
    if (dispatching || closing) return;
    dispatching = true;
    try {
        const pending = await getPendingNotificationIds();
        for (const notification of pending) {
            await deliveryQueue.add(
                "deliver-notification",
                { notificationId: notification.id },
                {
                    jobId: notification.id,
                    attempts: retryAttempts,
                    backoff: {
                        type: "exponential",
                        delay: deliveryRetryBaseDelay
                    },
                    removeOnComplete: 1000,
                    removeOnFail: false
                }
            );
            await markNotificationQueued(notification.id);
        }
    } catch (error) {
        console.error("Failed to dispatch pending notifications", error);
    } finally {
        dispatching = false;
    }
};

const enqueueDeliveryDeadLetters = async () => {
    if (deadLettering || closing) return;
    deadLettering = true;
    try {
        const failed = await getPendingDeadLetterNotifications();
        for (const notification of failed) {
            await deadLetterQueue.add(
                "delivery-failed",
                {
                    notificationId: notification.id,
                    candidateId: notification.candidateId,
                    eventId: notification.eventId,
                    eventType: notification.eventType,
                    attemptCount: notification.attemptCount,
                    lastError: notification.lastError
                },
                { jobId: notification.id }
            );
            await markNotificationDeadLetterEnqueued(notification.id);
        }
    } catch (error) {
        console.error("Failed to enqueue notification delivery DLQ records", error);
    } finally {
        deadLettering = false;
    }
};

const deliverJob = async (job: Job<{ notificationId: string }>) => {
    const notificationId = job.data.notificationId;
    const notification = await getNotificationForDelivery(notificationId);
    if (!notification) throw new Error("NOTIFICATION_NOT_FOUND");
    const deliveryProvider = notification.channel === "EMAIL"
        ? providers.email
        : providers.sms;
    return deliverNotification(
        notificationId,
        deliveryProvider,
        job.attemptsMade + 1,
        retryAttempts
    );
};

const startWorker = async () => {
    await connectNotificationDatabase();
    await resetNotificationRecoveryState();

    deliveryWorker = new Worker("notification-delivery", deliverJob, {
        connection: redis,
        concurrency
    });
    deliveryWorker.on("error", (error) => {
        console.error("Notification delivery worker error:", error);
    });
    deliveryWorker.on("failed", (job, error) => {
        console.error("Notification delivery attempt failed", {
            notificationId: job?.data.notificationId,
            attemptsMade: job?.attemptsMade,
            error: error.message
        });
        if (job && job.attemptsMade >= retryAttempts) {
            void releaseNotificationForRecovery(
                job.data.notificationId,
                error.message
            ).catch((recoveryError) => {
                console.error(
                    "Failed to release notification for durable recovery",
                    recoveryError
                );
            });
        }
    });

    await connectRabbitMQ();
    rabbitChannel = getRabbitChannel();
    const activeRabbitChannel = rabbitChannel;
    const result = await activeRabbitChannel.consume(
        NOTIFICATION_EVENTS_QUEUE,
        (message) => {
            if (!message) return;
            void handleEvent(activeRabbitChannel, message);
        },
        { noAck: false }
    );
    consumerTag = result.consumerTag;

    dispatchTimer = setInterval(() => {
        void dispatchPendingNotifications();
    }, 1000);
    deadLetterTimer = setInterval(() => {
        void enqueueDeliveryDeadLetters();
    }, 2000);
    await dispatchPendingNotifications();
    await enqueueDeliveryDeadLetters();
    console.info("Notification Worker started");
};

const shutdown = async () => {
    if (closing) return;
    closing = true;
    if (dispatchTimer) clearInterval(dispatchTimer);
    if (deadLetterTimer) clearInterval(deadLetterTimer);
    try {
        if (consumerTag && rabbitChannel) {
            await rabbitChannel.cancel(consumerTag);
        }
        if (deliveryWorker) await deliveryWorker.close();
        await deliveryQueue.close();
        await deadLetterQueue.close();
        await closeRabbitMQ();
        await redis.quit();
        await disconnectNotificationDatabase();
    } catch (error) {
        console.error("Notification Worker shutdown failed", error);
        process.exitCode = 1;
    }
};

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());

startWorker().catch(async (error) => {
    console.error("Notification Worker failed to start", error);
    process.exitCode = 1;
    await shutdown();
});
