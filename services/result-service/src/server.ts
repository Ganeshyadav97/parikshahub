import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";

const port = Number(process.env.PORT ?? 5006);

const startServer = async () => {
    const required = ["DATABASE_URL", "RESULT_INTERNAL_API_KEY"];
    const missing = required.filter((name) => !process.env[name]);
    if (missing.length > 0) {
        throw new Error(`Missing Result Service configuration: ${missing.join(", ")}`);
    }

    await prisma.$connect();
    const server = app.listen(port, () => {
        console.log(`Result Service running on port ${port}`);
    });

    const shutdown = async () => {
        await new Promise<void>((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        await prisma.$disconnect();
    };
    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
};

startServer().catch(async (error: unknown) => {
    console.error("Result Service startup failed:", error);
    await prisma.$disconnect();
    process.exitCode = 1;
});
