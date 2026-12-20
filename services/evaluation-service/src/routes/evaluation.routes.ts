import multer from "multer";
import { Router, type RequestHandler } from "express";
import {
    createAnswerKey,
    createScanBatch,
    getSheetResult,
    ingestSheet
} from "../controllers/evaluation.controller.js";
import { requireEvaluationApiKey } from "../middlewares/internalAuth.middleware.js";

const router = Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 15 * 1024 * 1024,
        files: 1
    }
});

const parseImageUpload: RequestHandler = (req, res, next) => {
    upload.single("image")(req, res, (error: unknown) => {
        if (error instanceof multer.MulterError) {
            return res.status(400).json({
                success: false,
                message: error.code === "LIMIT_FILE_SIZE"
                    ? "Scan image exceeds the 15 MB limit"
                    : "Invalid scan image upload"
            });
        }
        if (error) return next(error);
        next();
    });
};

router.use(requireEvaluationApiKey);
router.post("/answer-keys", createAnswerKey);
router.post("/batches", createScanBatch);
router.post("/batches/:batchId/sheets", parseImageUpload, ingestSheet);
router.get("/sheets/:sheetId/result", getSheetResult);

export default router;
