import type { Request, Response } from "express";
import { loginCandidate } from "../services/auth.service.js";
import { generateAccessToken } from "../config/jwt.js";
import { createRefreshToken } from "../services/refreshToken.service.js";
export const login = async (req: Request, res: Response) => {
    try {
        // 1. Verify candidate credentials
        const candidate = await loginCandidate(req.body);

        // 2. Generate access token
        const accessToken = generateAccessToken(candidate.id);

        // 3. Generate and store refresh token hash
        const refreshToken = await createRefreshToken(candidate.id);

        // 4. Return both tokens
        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                candidate,
                accessToken,
                refreshToken
            }
        });

    } catch (error) {
        if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        console.error("Candidate login error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};