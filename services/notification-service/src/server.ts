import "dotenv/config";
import app from "./app.js";
import {
    connectNotificationDatabase,
    disconnectNotificationDatabase
} from "./config/database.js";

const port = Number(process.env.PORT ?? 5008);

const startServer = async () => {
    const missing = ["DATABASE_URL", "JWT_SECRET"].filter(
        (name) => !process.env[name]
    );
    if (missing.length > 0) {
        throw new Error(
            `Missing Notification Service configuration: ${missing.join(", ")}`
        );
    }
    await connectNotificationDatabase();
    const server = app.listen(port, () => {
        console.log(`Notification Service running on port ${port}`);
    });

    const shutdown = async () => {
        await new Promise<void>((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        await disconnectNotificationDatabase();
    };
    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
};

startServer().catch(async (error: unknown) => {
    console.error("Notification Service startup failed:", error);
    await disconnectNotificationDatabase();
    process.exitCode = 1;
});
