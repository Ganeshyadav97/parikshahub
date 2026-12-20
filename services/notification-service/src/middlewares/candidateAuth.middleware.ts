import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { canAccessNotificationCandidate } from "../services/candidateAccess.js";

export const authenticateNotificationCandidate = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        return res.status(503).json({
            success: false,
            message: "Candidate authentication is not configured"
        });
    }

    const header = req.get("authorization");
    if (!header?.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Authorization token missing"
        });
    }
    const candidateId = req.params.candidateId;
    if (typeof candidateId !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid candidate ID"
        });
    }

    try {
        const decoded = jwt.verify(header.slice("Bearer ".length), secret);
        const authenticatedCandidateId =
            typeof decoded === "object" &&
            decoded !== null &&
            "candidateId" in decoded &&
            typeof decoded.candidateId === "string"
                ? decoded.candidateId
                : null;
        if (!authenticatedCandidateId) throw new Error("INVALID_CANDIDATE_TOKEN");
        if (!canAccessNotificationCandidate(authenticatedCandidateId, candidateId)) {
            return res.status(403).json({
                success: false,
                message: "You can only view your own notifications"
            });
        }
        res.locals.candidateId = authenticatedCandidateId;
        next();
    } catch {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};
