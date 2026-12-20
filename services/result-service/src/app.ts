import cors from "cors";
import express from "express";
import resultRoutes from "./routes/result.routes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        service: "Result Service",
        status: "Running"
    });
});

app.use("/api/results", resultRoutes);

export default app;
