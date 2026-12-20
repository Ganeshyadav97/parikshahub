export type EventFailureDisposition = "RETRY" | "DEAD_LETTER";

export const getEventFailureDisposition = (
    permanent: boolean,
    retryCount: number,
    maxRetries: number
): EventFailureDisposition =>
    permanent || retryCount >= maxRetries ? "DEAD_LETTER" : "RETRY";

export const getEventRetryDelayMs = (
    retryCount: number,
    baseDelayMs = 5000,
    maxDelayMs = 300000
) => {
    if (
        !Number.isInteger(retryCount) ||
        retryCount < 0 ||
        !Number.isInteger(baseDelayMs) ||
        baseDelayMs < 1 ||
        !Number.isInteger(maxDelayMs) ||
        maxDelayMs < baseDelayMs
    ) {
        throw new Error("INVALID_EVENT_RETRY_POLICY");
    }
    return Math.min(baseDelayMs * (2 ** retryCount), maxDelayMs);
};
