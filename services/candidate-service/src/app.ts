
import express from "express";
import cors from "cors";
import candidateRoutes from "./routes/candidate.routes.js";
import authRoutes from "./routes/auth.routes.js";
const app = express();

// Global middleware
app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        service: "Candidate Service",
        status: "Running"
    });
});

// Candidate routes
app.use("/api/candidates", candidateRoutes);
// Auth routes
app.use("/api/auth", authRoutes);

export default app;
