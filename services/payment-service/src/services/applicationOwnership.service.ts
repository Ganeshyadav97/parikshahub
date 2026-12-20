interface AllocationOwnerResponse {
    success?: boolean;
    data?: { candidateId?: unknown };
}

export const verifyApplicationOwnership = async (
    applicationId: string,
    candidateId: string
) => {
    const allocationUrl = process.env.ALLOCATION_SERVICE_URL;
    const internalApiKey = process.env.ALLOCATION_INTERNAL_API_KEY;
    if (!allocationUrl || !internalApiKey) {
        throw new Error("APPLICATION_OWNERSHIP_VERIFICATION_UNAVAILABLE");
    }

    let response: Response;
    try {
        response = await fetch(
            `${allocationUrl.replace(/\/+$/, "")}/api/allocations/applications/${encodeURIComponent(applicationId)}/owner`,
            {
                headers: { authorization: `Bearer ${internalApiKey}` },
                signal: AbortSignal.timeout(5000)
            }
        );
    } catch {
        throw new Error("APPLICATION_OWNERSHIP_VERIFICATION_UNAVAILABLE");
    }

    if (response.status === 404) {
        throw new Error("APPLICATION_NOT_FOUND");
    }
    if (!response.ok) {
        throw new Error("APPLICATION_OWNERSHIP_VERIFICATION_UNAVAILABLE");
    }

    let payload: AllocationOwnerResponse;
    try {
        payload = await response.json() as AllocationOwnerResponse;
    } catch {
        throw new Error("APPLICATION_OWNERSHIP_VERIFICATION_UNAVAILABLE");
    }
    const ownerId = payload.data?.candidateId;
    if (payload.success !== true || typeof ownerId !== "string") {
        throw new Error("APPLICATION_OWNERSHIP_VERIFICATION_UNAVAILABLE");
    }
    if (ownerId !== candidateId) {
        throw new Error("APPLICATION_NOT_OWNED_BY_CANDIDATE");
    }
};
