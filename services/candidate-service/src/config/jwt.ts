import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "15m";

if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
}

export const generateAccessToken = (candidateId: string) => {
    return jwt.sign(
        { candidateId },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
    );
};

export const generateAdminAccessToken = (adminId: string) => {
    const secret = process.env.ADMIN_JWT_SECRET;
    if (!secret) {
        throw new Error("ADMIN_JWT_SECRET is not configured");
    }
    return jwt.sign(
        { adminId, role: "ADMIN" },
        secret,
        {
            algorithm: "HS256",
            expiresIn: (process.env.ADMIN_JWT_EXPIRES_IN || "15m") as jwt.SignOptions["expiresIn"],
            issuer: "parikshahub-candidate-service",
            audience: "parikshahub-admin"
        }
    );
};