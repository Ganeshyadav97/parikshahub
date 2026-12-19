import { randomBytes, createHash } from "crypto";
import prisma from "../config/database.js";
import { generateAccessToken } from "../config/jwt.js";
const REFRESH_TOKEN_TTL_DAYS = Number(
    process.env.REFRESH_TOKEN_TTL_DAYS || 7
);

export const createRefreshToken = async (candidateId: string) => {

    // Generate a cryptographically secure random token
    const refreshToken = randomBytes(64).toString("hex");

    // Hash the token before storing it
    const tokenHash = createHash("sha256")
        .update(refreshToken)
        .digest("hex");

    // Calculate expiration date
    const expiresAt = new Date(
        Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
    );

    // Store hashed token in database
    await prisma.refreshToken.create({
        data: {
            tokenHash,
            candidateId,
            expiresAt
        }
    });

    // Return raw token to the caller
    return refreshToken;
};
export const refreshCandidateTokens = async (token: string) => {

    // 1. Hash the received refresh token
    const tokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

    // 2. Find the token in database
    const existingToken = await prisma.refreshToken.findUnique({
        where: { tokenHash }
    });

    // 3. Validate token
    if (
        !existingToken ||
        existingToken.revokedAt ||
        existingToken.expiresAt <= new Date()
    ) {
        throw new Error("INVALID_REFRESH_TOKEN");
    }

    // 4. Generate new tokens
    const newRefreshToken = randomBytes(64).toString("hex");

    const newTokenHash = createHash("sha256")
        .update(newRefreshToken)
        .digest("hex");

    const expiresAt = new Date(
        Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
    );

    const accessToken = generateAccessToken(existingToken.candidateId);

    // 5. Atomically revoke old token and save new token
    await prisma.$transaction(async (tx) => {

        const revoked = await tx.refreshToken.updateMany({
            where: {
                id: existingToken.id,
                revokedAt: null
            },
            data: {
                revokedAt: new Date()
            }
        });

        if (revoked.count !== 1) {
            throw new Error("INVALID_REFRESH_TOKEN");
        }

        await tx.refreshToken.create({
            data: {
                tokenHash: newTokenHash,
                candidateId: existingToken.candidateId,
                expiresAt
            }
        });
    });

    return {
        accessToken,
        refreshToken: newRefreshToken
    };
};
export const revokeRefreshToken = async (token: string) => {
    const tokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

    const result = await prisma.refreshToken.updateMany({
        where: {
            tokenHash,
            revokedAt: null
        },
        data: {
            revokedAt: new Date()
        }
    });

    if (result.count !== 1) {
        throw new Error("INVALID_REFRESH_TOKEN");
    }
};