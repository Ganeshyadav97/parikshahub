import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";
import { closeEvaluationQueue, getEvaluationQueue } from "./config/queue.js";
import { validateObjectStorageConfiguration } from "./config/objectStorage.js";
import {
    startAnswerSheetQueueRecovery,
    stopAnswerSheetQueueRecovery
} from "./services/evaluation.service.js";

const port = Number(process.env.PORT ?? 5005);

const validateEnvironment = () => {
    const required = ["DATABASE_URL", "REDIS_URL", "EVALUATION_INTERNAL_API_KEY"];
    const missing = required.filter((name) => !process.env[name]);
    if (missing.length > 0) {
        throw new Error(`Missing Evaluation Service configuration: ${missing.join(", ")}`);
    }
};

const startServer = async () => {
    validateEnvironment();
    validateObjectStorageConfiguration();
    await prisma.$connect();
    await getEvaluationQueue().waitUntilReady();
    startAnswerSheetQueueRecovery();

    const server = app.listen(port, () => {
        console.log(`Evaluation Service running on port ${port}`);
    });
    const shutdown = async () => {
        stopAnswerSheetQueueRecovery();
        await new Promise<void>((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        await closeEvaluationQueue();
        await prisma.$disconnect();
    };
    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
};

startServer().catch(async (error: unknown) => {
    console.error("Evaluation Service startup failed:", error);
    await prisma.$disconnect();
    process.exitCode = 1;
});
