export type CardStatus = "PROCESSING" | "READY" | "REVOKED";

export const allocationEventDisposition = (
    existingEventCard: { status: CardStatus } | null,
    latestCard: { status: CardStatus } | null,
    revokedAt: Date | null,
    assignedAt: Date
): "SKIP" | "RESUME" | "REVOKED" | "GENERATE" => {
    if (existingEventCard) {
        return existingEventCard.status === "PROCESSING" ? "RESUME" : "SKIP";
    }
    if (revokedAt && revokedAt.getTime() >= assignedAt.getTime()) {
        return "REVOKED";
    }
    if (latestCard?.status === "READY" || latestCard?.status === "PROCESSING") {
        return "SKIP";
    }
    return "GENERATE";
};

export const canVerifyCard = (status: CardStatus) => status === "READY";
