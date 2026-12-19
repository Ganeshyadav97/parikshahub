import type { Request, Response } from "express";
import { refreshCandidateTokens } from "../services/refreshToken.service.js";

export const refreshTokens = async (req: Request, res: Response) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(400).json({
                success: false,
                message: "Refresh token is required"
            });
        }

        const tokens = await refreshCandidateTokens(refreshToken);

        return res.status(200).json({
            success: true,
            message: "Tokens refreshed successfully",
            data: tokens
        });

    } catch (error) {
        if (
            error instanceof Error &&
            error.message === "INVALID_REFRESH_TOKEN"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid, expired or revoked refresh token"
            });
        }

        console.error("Refresh token error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};