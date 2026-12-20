export const canAccessNotificationCandidate = (
    authenticatedCandidateId: string,
    requestedCandidateId: string
) => authenticatedCandidateId === requestedCandidateId;
