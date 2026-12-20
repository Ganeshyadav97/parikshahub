export interface AdmitCardCandidateProfile {
    id: string;
    fullName: string;
}

export const getCandidateProfileForCard = async (
    candidateId: string
): Promise<AdmitCardCandidateProfile> => {
    const baseUrl = process.env.CANDIDATE_SERVICE_URL;
    const apiKey = process.env.CANDIDATE_INTERNAL_API_KEY;
    if (!baseUrl) throw new Error("CANDIDATE_SERVICE_URL is not configured");
    if (!apiKey) throw new Error("CANDIDATE_INTERNAL_API_KEY is not configured");

    const url = new URL(
        `/api/candidates/internal/${encodeURIComponent(candidateId)}/admit-card-profile`,
        baseUrl
    );
    const response = await fetch(url, {
        headers: { "x-internal-api-key": apiKey }
    });
    if (response.status === 404) throw new Error("CANDIDATE_NOT_FOUND");
    if (!response.ok) {
        throw new Error(`Candidate Service returned ${response.status}`);
    }

    const body: unknown = await response.json();
    if (
        typeof body !== "object" ||
        body === null ||
        !("data" in body) ||
        typeof body.data !== "object" ||
        body.data === null ||
        !("id" in body.data) ||
        !("fullName" in body.data) ||
        typeof body.data.id !== "string" ||
        typeof body.data.fullName !== "string"
    ) {
        throw new Error("INVALID_CANDIDATE_PROFILE_RESPONSE");
    }

    return { id: body.data.id, fullName: body.data.fullName };
};
