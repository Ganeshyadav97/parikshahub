import { clients } from "./apiClient.js";

export const getMyProfile = async () => {
    const response = await clients.candidate.get("/api/candidates/me");
    return response.data.data;
};
