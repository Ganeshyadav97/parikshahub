import { timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export const requireEvaluationApiKey = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const expected = process.env.EVALUATION_INTERNAL_API_KEY;
    const adminJwtSecret = process.env.ADMIN_JWT_SECRET;
    if (!expected && !adminJwtSecret) {
        return res.status(503).json({
            success: false,
            message: "Evaluation API authentication is not configured"
        });
    }

    const token = req.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (token && adminJwtSecret) {
        try {
            const payload = jwt.verify(token, adminJwtSecret, {
                algorithms: ["HS256"],
                issuer: "parikshahub-candidate-service",
                audience: "parikshahub-admin"
            });
            if (
                typeof payload === "object" &&
                payload.role === "ADMIN" &&
                typeof payload.adminId === "string"
            ) {
                return next();
            }
        } catch {
            // Fall through to the existing internal service key check.
        }
    }

    const provided = req.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const expectedBuffer = Buffer.from(expected ?? "");
    const providedBuffer = Buffer.from(provided);
    const valid = Boolean(expected) &&
        expectedBuffer.length === providedBuffer.length &&
        timingSafeEqual(expectedBuffer, providedBuffer);
    if (!valid) {
        return res.status(401).json({
            success: false,
            message: "Internal service authorization required"
        });
    }
    next();
};
