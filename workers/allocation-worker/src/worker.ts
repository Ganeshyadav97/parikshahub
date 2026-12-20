import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({
    path: fileURLToPath(new URL("../../../services/allocation-service/.env", import.meta.url)),
    override: true
});

const startWorker = async () => {
    try {
        console.log("RabbitMQ URL configured:", Boolean(process.env.RABBITMQ_URL));

        const { connectRabbitMQ, closeRabbitMQ } = await import("./config/rabbitmq.js");
        const { startAllocationConsumer } = await import("./consumers/application.consumer.js");
        const { startEligibilityConsumer } = await import("./consumers/eligibility.consumer.js");

        await connectRabbitMQ();
        await startAllocationConsumer();
        await startEligibilityConsumer();

        console.log("Allocation Worker started successfully");
        let stopping = false;
        const shutdown = async (signal: string) => {
            if (stopping) return;
            stopping = true;
            console.log(`Allocation Worker shutting down (${signal})`);
            try {
                await closeRabbitMQ();
                process.exitCode = 0;
            } catch (error) {
                console.error("Allocation Worker shutdown failed:", error);
                process.exitCode = 1;
            }
        };
        process.once("SIGINT", () => void shutdown("SIGINT"));
        process.once("SIGTERM", () => void shutdown("SIGTERM"));
    } catch (error) {
        console.error("Allocation Worker startup failed:", error);
        process.exit(1);
    }
};

startWorker();