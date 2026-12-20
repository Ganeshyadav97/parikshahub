import { timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

export const requireInternalApiKey = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const expected = process.env.INTERNAL_API_KEY;
    if (!expected) {
        return res.status(503).json({
            success: false,
            message: "Internal API authentication is not configured"
        });
    }

    const provided = req.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(provided);
    const valid = expectedBuffer.length === providedBuffer.length &&
        timingSafeEqual(expectedBuffer, providedBuffer);
    if (!valid) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized"
        });
    }

    next();
};
