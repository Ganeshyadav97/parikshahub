import type { Request, Response } from "express";
import { revokeRefreshToken } from "../services/refreshToken.service.js";

export const logout = async (req: Request, res: Response) => {
    try {
        const { refreshToken } = req.body;

        if (
            typeof refreshToken !== "string" ||
            refreshToken.length !== 128
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid refresh token is required"
            });
        }

        await revokeRefreshToken(refreshToken);

        return res.status(200).json({
            success: true,
            message: "Logout successful"
        });
    } catch (error) {
        if (
            error instanceof Error &&
            error.message === "INVALID_REFRESH_TOKEN"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or already revoked refresh token"
            });
        }

        console.error("Logout error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};