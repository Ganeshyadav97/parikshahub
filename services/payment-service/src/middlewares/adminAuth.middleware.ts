import type { RequestHandler } from "express";
import { timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

export const requirePaymentAdminKey: RequestHandler = (req, res, next) => {
    const expectedKey = process.env.PAYMENT_ADMIN_API_KEY;
    const adminJwtSecret = process.env.ADMIN_JWT_SECRET;
    if (!expectedKey && !adminJwtSecret) {
        return res.status(503).json({
            success: false,
            message: "Payment administration authentication is not configured"
        });
    }

    const token = req.header("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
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
            // Fall through to the existing internal admin key check.
        }
    }

    const expected = expectedKey ? Buffer.from(expectedKey) : Buffer.alloc(0);
    const provided = expectedKey
        ? Buffer.from(req.header("authorization")?.replace(/^Bearer\s+/i, "") ?? "")
        : Buffer.alloc(0);
    if (expectedKey && expected.length === provided.length && timingSafeEqual(expected, provided)) {
        return next();
    }

    return res.status(401).json({
        success: false,
        message: "Admin authorization required"
    });
};
