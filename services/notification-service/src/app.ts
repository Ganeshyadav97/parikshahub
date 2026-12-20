import cors from "cors";
import express from "express";
import notificationRoutes from "./routes/notification.routes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "256kb" }));

app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        service: "Notification Service",
        status: "Running"
    });
});

app.use("/api/notifications", notificationRoutes);

export default app;
