import type { Request, Response } from "express";
import {
    answerKeySchema,
    answerSheetMetadataSchema,
    scanBatchSchema
} from "../validators/evaluation.validator.js";
import {
    getEvaluationResult,
    ingestAnswerSheet,
    registerAnswerKey,
    registerScanBatch
} from "../services/evaluation.service.js";

const respondWithError = (
    res: Response,
    error: unknown,
    operation: string
) => {
    if (error instanceof Error) {
        const clientErrors: Record<string, { status: number; message: string }> = {
            ANSWER_KEY_VERSION_CONFLICT: {
                status: 409,
                message: "That answer-key version already exists with different content"
            },
            ANSWER_KEY_NOT_FOUND: {
                status: 404,
                message: "Answer key not found"
            },
            SCAN_BATCH_IDEMPOTENCY_CONFLICT: {
                status: 409,
                message: "Batch idempotency key conflicts with existing metadata"
            },
            ANSWER_SHEET_IDEMPOTENCY_CONFLICT: {
                status: 409,
                message: "Sheet idempotency key conflicts with existing content"
            },
            SCAN_BATCH_NOT_FOUND: {
                status: 404,
                message: "Scan batch not found"
            },
            SCAN_BATCH_CLOSED: {
                status: 409,
                message: "Scan batch is closed"
            },
            SCAN_BATCH_SHEET_COUNT_EXCEEDED: {
                status: 409,
                message: "Scan batch already has its expected number of sheets"
            },
            INVALID_SCAN_IMAGE: {
                status: 400,
                message: "Upload a valid JPEG or PNG scan image"
            },
            EVALUATION_QUEUE_UNAVAILABLE: {
                status: 503,
                message: "Evaluation queue is temporarily unavailable; retry the request"
            }
        };
        const match = clientErrors[error.message];
        if (match) {
            return res.status(match.status).json({
                success: false,
                message: match.message
            });
        }
    }

    console.error(`${operation} failed:`, error);
    return res.status(500).json({
        success: false,
        message: `${operation} failed`
    });
};

export const createAnswerKey = async (req: Request, res: Response) => {
    const validation = answerKeySchema.safeParse(req.body);
    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.issues
        });
    }

    try {
        const result = await registerAnswerKey(validation.data);
        return res.status(result.duplicate ? 200 : 201).json({
            success: true,
            data: result
        });
    } catch (error) {
        return respondWithError(res, error, "Answer key registration");
    }
};

export const createScanBatch = async (req: Request, res: Response) => {
    const validation = scanBatchSchema.safeParse(req.body);
    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.issues
        });
    }

    try {
        const result = await registerScanBatch(validation.data);
        return res.status(result.duplicate ? 200 : 201).json({
            success: true,
            data: result
        });
    } catch (error) {
        return respondWithError(res, error, "Scan batch registration");
    }
};

export const ingestSheet = async (req: Request, res: Response) => {
    const batchId = req.params.batchId;
    if (typeof batchId !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid batch ID"
        });
    }
    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: "An image file is required in the image field"
        });
    }

    let responses: unknown;
    try {
        responses = JSON.parse(req.body.responses);
    } catch {
        return res.status(400).json({
            success: false,
            message: "responses must be a JSON object"
        });
    }
    const validation = answerSheetMetadataSchema.safeParse({
        externalSheetId: req.body.externalSheetId,
        candidateId: req.body.candidateId,
        applicationId: req.body.applicationId,
        responses
    });
    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.issues
        });
    }

    try {
        const result = await ingestAnswerSheet(
            batchId,
            validation.data,
            req.file.mimetype,
            req.file.buffer
        );
        return res.status(result.duplicate ? 200 : 201).json({
            success: true,
            data: {
                answerSheetId: result.answerSheet.id,
                status: result.answerSheet.status,
                duplicate: result.duplicate
            }
        });
    } catch (error) {
        return respondWithError(res, error, "Answer sheet ingestion");
    }
};

export const getSheetResult = async (req: Request, res: Response) => {
    const sheetId = req.params.sheetId;
    if (typeof sheetId !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid answer sheet ID"
        });
    }

    try {
        const result = await getEvaluationResult(sheetId);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Evaluation result not found"
            });
        }
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        return respondWithError(res, error, "Evaluation result retrieval");
    }
};
