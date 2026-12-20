import express from "express";
import cors from "cors";
import allocationRoutes from "./routes/allocation.routes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        service: "Allocation Service",
        status: "Running"
    });
});

app.use("/api/allocations", allocationRoutes);

export default app;