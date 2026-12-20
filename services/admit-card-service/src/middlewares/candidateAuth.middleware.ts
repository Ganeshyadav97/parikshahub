import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

interface CandidateToken {
    candidateId: string;
}

export const authenticateCandidate = (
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

    try {
        const decoded = jwt.verify(header.slice("Bearer ".length), secret);
        if (
            typeof decoded !== "object" ||
            decoded === null ||
            typeof (decoded as CandidateToken).candidateId !== "string"
        ) {
            throw new Error("INVALID_CANDIDATE_TOKEN");
        }

        res.locals.candidateId = (decoded as CandidateToken).candidateId;
        next();
    } catch {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};
