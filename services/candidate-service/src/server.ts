import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";
import { connectRabbitMQ } from "./config/rabbitmq.js";

const PORT = process.env.PORT || 5001;

async function startServer() {
    try {
        await prisma.$connect();
        console.log("PostgreSQL connected successfully");

        await connectRabbitMQ();

        app.listen(PORT, () => {
            console.log(`Candidate Service running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Service startup failed:", error);
        process.exit(1);
    }
}

startServer();