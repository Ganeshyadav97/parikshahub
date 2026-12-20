import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";

const port = Number(process.env.PORT ?? 5004);

const startServer = async () => {
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not configured");
    }
    await prisma.$connect();
    app.listen(port, () => {
        console.log(`Exam Service running on port ${port}`);
    });
};

startServer().catch((error: unknown) => {
    console.error("Exam Service startup failed:", error);
    process.exitCode = 1;
});

const shutdown = async () => {
    await prisma.$disconnect();
    process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
