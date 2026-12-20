import express from "express";
import cors from "cors";
import examRoutes from "./routes/exam.routes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        service: "Exam Service",
        status: "Running"
    });
});

app.use("/api/exams", examRoutes);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = error instanceof Error ? error.message : "INTERNAL_SERVER_ERROR";
    const knownErrors: Record<string, { status: number; message: string }> = {
        EXAM_NOT_FOUND: { status: 404, message: "Exam not found" },
        EXAM_SHIFT_NOT_FOUND: { status: 404, message: "Exam shift not found" },
        CENTRE_NOT_FOUND: { status: 404, message: "Centre not found" },
        DISTRICT_NOT_FOUND: { status: 404, message: "District not found" },
        EXAM_FINALIZED: { status: 409, message: "Finalized exam configuration is immutable" },
        EXAM_SHIFT_OVERLAP: { status: 409, message: "Exam shift overlaps an existing shift" },
        ANSWER_KEY_QUESTION_MISMATCH: { status: 400, message: "Answer key includes a question outside this exam" },
        EXAM_REQUIRES_SHIFT: { status: 409, message: "Add at least one shift before finalizing" },
        EXAM_SHIFT_REQUIRES_CAPACITY: { status: 409, message: "Every shift needs at least one centre capacity" },
        EXAM_REQUIRES_QUESTIONS: { status: 409, message: "Add at least one question before finalizing" },
        EXAM_REQUIRES_ANSWER_KEY: { status: 409, message: "Add an answer-key version before finalizing" },
        ANSWER_KEY_INCOMPLETE: { status: 409, message: "Latest answer-key version must cover every question" }
    };

    const knownError = knownErrors[message];
    if (knownError) {
        return res.status(knownError.status).json({ success: false, message: knownError.message });
    }

    if (error instanceof Error && "code" in error) {
        if (error.code === "P2002") {
            return res.status(409).json({ success: false, message: "A record with these unique values already exists" });
        }
        if (error.code === "P2003") {
            return res.status(400).json({ success: false, message: "A referenced record does not exist" });
        }
        if (error.code === "P2034") {
            return res.status(409).json({ success: false, message: "Concurrent configuration change; retry the request" });
        }
    }

    console.error("Exam Service request failed:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
});

export default app;
