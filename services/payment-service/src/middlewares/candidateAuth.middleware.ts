import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

type CandidateToken = jwt.JwtPayload & { candidateId: string };

export const requireCandidate: RequestHandler = (req, res, next) => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        return res.status(503).json({
            success: false,
            message: "Candidate authentication is not configured"
        });
    }

    const authorization = req.header("authorization");
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Candidate authentication required"
        });
    }

    try {
        const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
        if (
            typeof payload !== "object" ||
            typeof payload.candidateId !== "string" ||
            payload.candidateId.length === 0
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid candidate token"
            });
        }

        res.locals.candidateId = (payload as CandidateToken).candidateId;
        next();
    } catch {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired candidate token"
        });
    }
};
