export type EligibilityStatus = "PENDING" | "PAID" | "WAIVED" | "INELIGIBLE";
export type EligibilityEventType =
    | "payment.succeeded"
    | "payment.failed"
    | "payment.refunded"
    | "fee_waiver.approved"
    | "fee_waiver.rejected";

export interface EligibilityEventRecord {
    eventId: string;
    eventType: EligibilityEventType;
    eventAt: Date;
}

const sameTimePriority: Record<EligibilityEventType, number> = {
    "payment.succeeded": 0,
    "payment.failed": 1,
    "fee_waiver.approved": 2,
    "fee_waiver.rejected": 3,
    "payment.refunded": 4
};

export const isEligibilityEventType = (
    eventType: string
): eventType is EligibilityEventType =>
    Object.hasOwn(sameTimePriority, eventType);

export const resolveEligibilityStatus = (
    events: readonly EligibilityEventRecord[]
): EligibilityStatus => {
    const orderedEvents = [...events].sort((left, right) =>
        left.eventAt.getTime() - right.eventAt.getTime() ||
        sameTimePriority[left.eventType] - sameTimePriority[right.eventType] ||
        left.eventId.localeCompare(right.eventId)
    );
    const latestPaymentEvent = [...orderedEvents].reverse().find((event) =>
        event.eventType.startsWith("payment.")
    );
    const latestWaiverEvent = [...orderedEvents].reverse().find((event) =>
        event.eventType.startsWith("fee_waiver.")
    );

    if (latestPaymentEvent?.eventType === "payment.refunded") return "INELIGIBLE";
    if (latestPaymentEvent?.eventType === "payment.succeeded") return "PAID";
    if (latestWaiverEvent?.eventType === "fee_waiver.approved") return "WAIVED";
    if (
        latestPaymentEvent?.eventType === "payment.failed" ||
        latestWaiverEvent?.eventType === "fee_waiver.rejected"
    ) {
        return "INELIGIBLE";
    }
    return "PENDING";
};
