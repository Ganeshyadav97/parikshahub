import { clients } from "./apiClient.js";

export const loginCandidate = async (credentials) => {
    const response = await clients.candidatePublic.post("/api/auth/login", credentials);
    return response.data.data;
};

export const loginAdmin = async (credentials) => {
    const response = await clients.candidatePublic.post(
        "/api/auth/admin/login",
        credentials
    );
    return response.data.data;
};

export const registerCandidate = async (candidate) => {
    const response = await clients.candidatePublic.post("/api/candidates/register", candidate);
    return response.data;
};

export const logoutCandidate = async (refreshToken) => {
    if (!refreshToken) return;
    await clients.candidatePublic.post("/api/auth/logout", { refreshToken });
};
