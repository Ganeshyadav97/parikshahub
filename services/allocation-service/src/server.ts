import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";
import { connectRabbitMQ } from "./config/rabbitmq.js";
import { startAllocationOutboxPublisher } from "./events/allocationOutboxPublisher.js";
const PORT = process.env.PORT || 5003;

async function startServer() {
    try {
        await prisma.$connect();
        console.log("Allocation database connected successfully");
        await connectRabbitMQ();
        startAllocationOutboxPublisher();
        app.listen(PORT, () => {
            console.log(`Allocation Service running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Allocation Service startup failed:", error);
        process.exit(1);
    }
}

startServer();