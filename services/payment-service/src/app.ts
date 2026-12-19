
import express from "express";
import cors from "cors";
import paymentRoutes from "./routes/payment.routes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        service: "Payment Service",
        status: "Running"
    });
});

app.use("/api/payments", paymentRoutes);

export default app;
