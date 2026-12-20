export interface SeatCandidate {
    id: string;
    centreId: string;
    seatNumber: string;
    groundFloorAccess: boolean;
    scribeSupported: boolean;
    centre: {
        districtCode: string;
        centreCode: string;
    };
}

export interface SeatPreference {
    districtCode: string;
    preferenceRank: number;
}

export const selectPreferredSeat = <TSeat extends SeatCandidate>(
    preferences: readonly SeatPreference[],
    seats: readonly TSeat[],
    needsGroundFloor: boolean,
    needsScribe: boolean
) => {
    const orderedSeats = [...seats].sort((left, right) =>
        left.centre.centreCode.localeCompare(right.centre.centreCode) ||
        left.seatNumber.localeCompare(right.seatNumber)
    );
    const orderedPreferences = [...preferences].sort((left, right) =>
        left.preferenceRank - right.preferenceRank
    );

    for (const preference of orderedPreferences) {
        const seat = orderedSeats.find((candidate) =>
            candidate.centre.districtCode === preference.districtCode &&
            (!needsGroundFloor || candidate.groundFloorAccess) &&
            (!needsScribe || candidate.scribeSupported)
        );
        if (seat) return { seat, preferenceRank: preference.preferenceRank };
    }

    return null;
};
