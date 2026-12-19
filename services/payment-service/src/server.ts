
import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";

const PORT = process.env.PORT || 5002;

async function startServer() {
    try {
        await prisma.$connect();

        console.log("Payment database connected successfully");

        app.listen(PORT, () => {
            console.log(`Payment Service running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Payment Service startup failed:", error);
        process.exit(1);
    }
}

startServer();
