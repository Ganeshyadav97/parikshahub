import { clients } from "./apiClient.js";

export const listMyAdmitCards = async () => {
    const response = await clients.admitCard.get("/api/admit-cards/me");
    return response.data.data;
};

export const downloadMyAdmitCard = async (applicationId) => {
    const response = await clients.admitCard.get(
        `/api/admit-cards/${encodeURIComponent(applicationId)}/download`,
        { responseType: "blob" }
    );
    return response.data;
};

export const verifyAdmitCardQr = async (token) => {
    const response = await clients.admitCard.get("/api/admit-cards/verify", {
        params: { token }
    });
    return response.data.data;
};
