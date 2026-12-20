import type { Request, Response } from "express";
import {
    createResultRevision,
    getPublishedCandidateResults,
    getPublicationRecipients,
    getPublishedResult,
    registerNormalisationVersion
} from "../services/result.service.js";
import {
    normalisationSchema,
    revisionSchema
} from "../validators/result.validator.js";

const respondWithError = (
    res: Response,
    error: unknown,
    operation: string
) => {
    if (error instanceof Error) {
        const clientErrors: Record<string, { status: number; message: string }> = {
            PUBLICATION_TIME_MUST_BE_IN_FUTURE: {
                status: 400,
                message: "Publication time must be in the future"
            },
            NORMALISATION_VERSION_ORDER_INVALID: {
                status: 409,
                message: "New normalisation versions must increase and publish later"
            },
            NORMALISATION_VERSION_CONFLICT: {
                status: 409,
                message: "That normalisation version already exists with different values"
            },
            EVALUATION_EVENT_CONFLICT: {
                status: 409,
                message: "Evaluation event conflicts with an event already processed"
            },
            EVALUATION_INPUT_NOT_FOUND: {
                status: 404,
                message: "Evaluation event not found"
            },
            REVISION_APPLICATION_MISMATCH: {
                status: 409,
                message: "Evaluation event does not belong to this application"
            },
            RESULT_REVISION_CONFLICT: {
                status: 409,
                message: "A conflicting revision request already exists"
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

export const createNormalisationVersion = async (
    req: Request,
    res: Response
) => {
    const validation = normalisationSchema.safeParse(req.body);
    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.issues
        });
    }
    try {
        const result = await registerNormalisationVersion(validation.data);
        return res.status(result.duplicate ? 200 : 201).json({
            success: true,
            data: result
        });
    } catch (error) {
        return respondWithError(res, error, "Normalisation version registration");
    }
};

export const requestResultRevision = async (
    req: Request,
    res: Response
) => {
    const validation = revisionSchema.safeParse(req.body);
    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.issues
        });
    }
    try {
        const result = await createResultRevision(
            validation.data.evaluationId,
            validation.data.applicationId,
            validation.data.reason
        );
        return res.status(result.duplicate ? 200 : 201).json({
            success: true,
            data: result
        });
    } catch (error) {
        return respondWithError(res, error, "Result revision request");
    }
};

export const getApplicationResult = async (
    req: Request,
    res: Response
) => {
    const applicationId = req.params.applicationId;
    if (typeof applicationId !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid application ID"
        });
    }

    try {
        const result = await getPublishedResult(applicationId);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Published result not found"
            });
        }
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        return respondWithError(res, error, "Result lookup");
    }
};

export const getCandidateResults = async (
    _req: Request,
    res: Response
) => {
    try {
        const results = await getPublishedCandidateResults(
            res.locals.candidateId as string
        );
        return res.status(200).json({ success: true, data: results });
    } catch (error) {
        return respondWithError(res, error, "Candidate result lookup");
    }
};

export const getPublishedRecipients = async (
    req: Request,
    res: Response
) => {
    const publicationId = req.params.publicationId;
    if (typeof publicationId !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid publication ID"
        });
    }
    try {
        const result = await getPublicationRecipients(publicationId);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Published result cohort not found"
            });
        }
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        return respondWithError(res, error, "Published result recipient lookup");
    }
};
