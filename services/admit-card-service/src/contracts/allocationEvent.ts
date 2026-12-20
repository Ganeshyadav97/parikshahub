export interface AllocationCompletedEvent {
    eventId: string;
    eventType: "allocation.completed";
    occurredAt: string;
    data: {
        applicationId: string;
        candidateId: string;
        applicationNumber: string;
        assignedAt: string;
        centreId: string;
        centreCode: string;
        centreName: string;
        centreAddress: string;
        seatNumber: string;
        shift: {
            id: string;
            shiftCode: string;
            examDate: string;
            startTime: string;
            endTime: string;
        };
    };
}

export interface AllocationRevokedEvent {
    eventId: string;
    eventType: "allocation.revoked";
    occurredAt: string;
    data: {
        applicationId: string;
        candidateId: string;
        reason: string;
        revokedAt: string;
    };
}
