import { clients } from "./apiClient.js";

export const getAllocationAudit = async (applicationId) => {
    const response = await clients.allocation.get(
        `/api/allocations/applications/${encodeURIComponent(applicationId)}/audit`
    );
    return response.data.data;
};

export const runAllocation = async (applicationId) => {
    const response = await clients.allocation.post("/api/allocations/run", {
        ...(applicationId ? { applicationId } : {})
    });
    return response.data.data;
};
