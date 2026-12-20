import "dotenv/config";
import app from "./app.js";
import { connectRabbitMQ, closeRabbitMQ } from "./config/rabbitmq.js";
import prisma from "./config/database.js";
import { validateObjectStorageConfiguration } from "./config/objectStorage.js";
import { startAllocationConsumer } from "./consumers/allocation.consumer.js";
import {
    startAdmitCardOutboxPublisher,
    stopAdmitCardOutboxPublisher
} from "./events/outboxPublisher.js";

const PORT = Number(process.env.PORT ?? 5007);

const validateEnvironment = () => {
    const required = [
        "JWT_SECRET",
        "QR_TOKEN_SECRET",
        "CANDIDATE_SERVICE_URL",
        "CANDIDATE_INTERNAL_API_KEY",
        "INTERNAL_API_KEY",
        "PUBLIC_BASE_URL"
    ];
    const missing = required.filter((name) => !process.env[name]);
    if (missing.length > 0) {
        throw new Error(`Missing Admit Card Service configuration: ${missing.join(", ")}`);
    }
};

const startServer = async () => {
    validateEnvironment();
    await prisma.$connect();
    validateObjectStorageConfiguration();
    await connectRabbitMQ();
    await startAllocationConsumer();
    startAdmitCardOutboxPublisher();

    const server = app.listen(PORT, () => {
        console.log(`Admit Card Service running on port ${PORT}`);
    });

    const shutdown = async () => {
        server.close();
        await stopAdmitCardOutboxPublisher();
        await closeRabbitMQ();
        await prisma.$disconnect();
    };
    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
};

startServer().catch((error: unknown) => {
    console.error("Admit Card Service startup failed:", error);
    process.exitCode = 1;
});
