import { timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export const requireResultApiKey = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const expected = process.env.RESULT_INTERNAL_API_KEY;
    const adminJwtSecret = process.env.ADMIN_JWT_SECRET;
    if (!expected && !adminJwtSecret) {
        return res.status(503).json({
            success: false,
            message: "Result API authentication is not configured"
        });
    }

    const provided = req.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    if (adminJwtSecret && provided) {
        try {
            const payload = jwt.verify(provided, adminJwtSecret, {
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

    const expectedBuffer = Buffer.from(expected ?? "");
    const providedBuffer = Buffer.from(provided);
    if (expected && (
        expectedBuffer.length !== providedBuffer.length ||
        !timingSafeEqual(expectedBuffer, providedBuffer)
    )) {
        return res.status(401).json({
            success: false,
            message: "Internal service authorization required"
        });
    }
    if (!expected) {
        return res.status(401).json({
            success: false,
            message: "Internal service authorization required"
        });
    }
    next();
};
