import { clients } from "./apiClient.js";

export const getMyResults = async () => {
    const response = await clients.result.get("/api/results/me");
    return response.data.data;
};

export const getApplicationResult = async (applicationId) => {
    const response = await clients.result.get(
        `/api/results/applications/${encodeURIComponent(applicationId)}`
    );
    return response.data.data;
};

export const createNormalisationVersion = async (parameters) => {
    const response = await clients.result.post(
        "/api/results/normalisations",
        parameters
    );
    return response.data.data;
};

export const requestResultRevision = async (revision) => {
    const response = await clients.result.post("/api/results/revisions", revision);
    return response.data.data;
};
