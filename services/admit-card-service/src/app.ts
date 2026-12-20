import express from "express";
import cors from "cors";
import admitCardRoutes from "./routes/admitCard.routes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "64kb" }));

app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        service: "Admit Card Service",
        status: "Running"
    });
});

app.use("/api/admit-cards", admitCardRoutes);

export default app;
