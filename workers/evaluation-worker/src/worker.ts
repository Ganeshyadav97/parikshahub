import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import {
    EVALUATION_QUEUE_NAME,
    markAnswerSheetFailed,
    processAnswerSheet
} from "@parikshahub/evaluation-service/worker-api";
import { connectRabbitMQ, closeRabbitMQ } from "./config/rabbitmq.js";
import { startOutboxPublisher, stopOutboxPublisher } from "./events/outboxPublisher.js";

dotenv.config({
    path: fileURLToPath(new URL("../../../services/evaluation-service/.env", import.meta.url))
});

const required = (name: string) => {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not configured`);
    return value;
};

const startWorker = async () => {
    required("DATABASE_URL");
    const concurrency = Number(process.env.EVALUATION_WORKER_CONCURRENCY ?? 4);
    if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 32) {
        throw new Error("EVALUATION_WORKER_CONCURRENCY must be an integer from 1 to 32");
    }
    const redis = new Redis(required("REDIS_URL"), {
        maxRetriesPerRequest: null
    });
    const deadLetterQueue = new Queue("evaluation-sheet-dead-letter", {
        connection: redis,
        defaultJobOptions: {
            removeOnComplete: false,
            removeOnFail: false
        }
    });

    await connectRabbitMQ();
    startOutboxPublisher();

    const worker = new Worker<{ answerSheetId: string }>(
        EVALUATION_QUEUE_NAME,
        async (job) => {
            if (!job.data.answerSheetId) {
                throw new Error("ANSWER_SHEET_ID_MISSING");
            }
            const result = await processAnswerSheet(job.data.answerSheetId);
            return {
                evaluationResultId: result.id,
                rawMarks: result.rawMarks,
                eventId: result.eventId
            };
        },
        {
            connection: redis,
            concurrency
        }
    );

    worker.on("completed", (job, result) => {
        console.log("Answer sheet evaluated:", job.data.answerSheetId, result);
    });
    const terminalFailureTasks = new Set<Promise<void>>();
    worker.on("failed", (job, error) => {
        if (!job || job.attemptsMade < (job.opts.attempts ?? 5)) return;

        const task = (async () => {
            const deadLetterId = `evaluation-${randomUUID()}`;
            await deadLetterQueue.add("failed-answer-sheet", {
                sourceJobId: job.id,
                answerSheetId: job.data.answerSheetId,
                failedAt: new Date().toISOString(),
                failureReason: error.message,
                attemptsMade: job.attemptsMade
            }, { jobId: deadLetterId });
            await markAnswerSheetFailed(job.data.answerSheetId, error.message);
            console.error(
                `Answer sheet moved to dead-letter queue (${job.data.answerSheetId}):`,
                error
            );
        })().catch((deadLetterError: unknown) => {
            console.error("Failed to persist terminal evaluation failure:", deadLetterError);
        });
        terminalFailureTasks.add(task);
        void task.finally(() => terminalFailureTasks.delete(task));
    });
    worker.on("error", (error) => {
        console.error("Evaluation Worker error:", error);
    });

    const shutdown = async () => {
        stopOutboxPublisher();
        await worker.close();
        await Promise.all(terminalFailureTasks);
        await deadLetterQueue.close();
        await redis.quit();
        await closeRabbitMQ();
    };
    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
    console.log("Evaluation Worker is consuming BullMQ jobs");
};

startWorker().catch((error: unknown) => {
    console.error("Evaluation Worker startup failed:", error);
    process.exitCode = 1;
});
