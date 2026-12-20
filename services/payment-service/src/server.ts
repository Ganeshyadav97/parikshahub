
import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";
import { startOutboxPublisher, stopOutboxPublisher } from "./events/outboxPublisher.js";

const PORT = process.env.PORT || 5002;

async function startServer() {
    try {
        await prisma.$connect();

        console.log("Payment database connected successfully");

        const server = app.listen(PORT, () => {
            console.log(`Payment Service running on port ${PORT}`);
        });
        startOutboxPublisher();

        const shutdown = async () => {
            server.close();
            await stopOutboxPublisher();
            await prisma.$disconnect();
            process.exit(0);
        };
        process.once("SIGINT", shutdown);
        process.once("SIGTERM", shutdown);
    } catch (error) {
        console.error("Payment Service startup failed:", error);
        process.exit(1);
    }
}

startServer();
