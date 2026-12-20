import { clients } from "./apiClient.js";
import { getAllocationAudit, runAllocation } from "./allocation.api.js";

export const createApplication = async (application) => {
    const response = await clients.allocation.post(
        "/api/allocations/applications",
        application
    );
    return response.data.data;
};

export { getAllocationAudit, runAllocation };
