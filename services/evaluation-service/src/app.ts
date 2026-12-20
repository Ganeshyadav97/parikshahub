import express from "express";
import cors from "cors";
import evaluationRoutes from "./routes/evaluation.routes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        service: "Evaluation Service",
        status: "Running"
    });
});

app.use("/api/evaluation", evaluationRoutes);

export default app;
