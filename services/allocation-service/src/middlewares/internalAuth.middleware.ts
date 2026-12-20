import type { RequestHandler } from "express";
import { timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

const isAdminToken = (token: string) => {
    const secret = process.env.ADMIN_JWT_SECRET;
    if (!secret) return false;
    try {
        const payload = jwt.verify(token, secret, {
            algorithms: ["HS256"],
            issuer: "parikshahub-candidate-service",
            audience: "parikshahub-admin"
        });
        return typeof payload === "object" &&
            payload.role === "ADMIN" &&
            typeof payload.adminId === "string";
    } catch {
        return false;
    }
};

const isInternalKey = (authorization: string | undefined, expected: string) => {
    const provided = authorization?.replace(/^Bearer\s+/i, "") ?? "";
    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(provided);
    return expectedBuffer.length === providedBuffer.length &&
        timingSafeEqual(expectedBuffer, providedBuffer);
};

export const requireInternalApiKey: RequestHandler = (req, res, next) => {
    const expectedKey = process.env.ALLOCATION_INTERNAL_API_KEY;
    if (!expectedKey) {
        return res.status(503).json({
            success: false,
            message: "Internal API authentication is not configured"
        });
    }

    if (!isInternalKey(req.header("authorization"), expectedKey)) {
        return res.status(401).json({
            success: false,
            message: "Internal service authorization required"
        });
    }

    next();
};

export const requireAllocationAdmin: RequestHandler = (req, res, next) => {
    const expectedKey = process.env.ALLOCATION_INTERNAL_API_KEY;
    const adminJwtSecret = process.env.ADMIN_JWT_SECRET;
    if (!expectedKey && !adminJwtSecret) {
        return res.status(503).json({
            success: false,
            message: "Allocation administration authentication is not configured"
        });
    }

    const token = req.header("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (token && isAdminToken(token)) return next();
    if (expectedKey && isInternalKey(req.header("authorization"), expectedKey)) {
        return next();
    }
    return res.status(401).json({
        success: false,
        message: "Admin authorization required"
    });
};
