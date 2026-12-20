import assert from "node:assert/strict";
import { test } from "node:test";
import {
    selectPreferredSeat,
    type SeatCandidate
} from "./seatSelection.js";

const seat = (
    districtCode: string,
    seatNumber: string,
    options: { groundFloorAccess?: boolean; scribeSupported?: boolean } = {}
): SeatCandidate => ({
    id: `${districtCode}-${seatNumber}`,
    centreId: `${districtCode}-centre`,
    seatNumber,
    groundFloorAccess: options.groundFloorAccess ?? false,
    scribeSupported: options.scribeSupported ?? false,
    centre: {
        districtCode,
        centreCode: `${districtCode}-centre`
    }
});

test("tries the second and third district preferences in rank order", () => {
    const preferences = [
        { districtCode: "FIRST", preferenceRank: 1 },
        { districtCode: "SECOND", preferenceRank: 2 },
        { districtCode: "THIRD", preferenceRank: 3 }
    ];

    assert.equal(
        selectPreferredSeat(preferences, [seat("SECOND", "01")], false, false)?.preferenceRank,
        2
    );
    assert.equal(
        selectPreferredSeat(preferences, [seat("THIRD", "01")], false, false)?.preferenceRank,
        3
    );
});

test("returns no seat when all preferred districts are unavailable", () => {
    const result = selectPreferredSeat(
        [
            { districtCode: "FIRST", preferenceRank: 1 },
            { districtCode: "SECOND", preferenceRank: 2 },
            { districtCode: "THIRD", preferenceRank: 3 }
        ],
        [seat("OTHER", "01")],
        false,
        false
    );

    assert.equal(result, null);
});

test("requires both accessibility features when both are requested", () => {
    const result = selectPreferredSeat(
        [{ districtCode: "DISTRICT", preferenceRank: 1 }],
        [
            seat("DISTRICT", "01", { groundFloorAccess: true }),
            seat("DISTRICT", "02", { scribeSupported: true }),
            seat("DISTRICT", "03", { groundFloorAccess: true, scribeSupported: true })
        ],
        true,
        true
    );

    assert.equal(result?.seat.seatNumber, "03");
});

test("honours each accessibility requirement independently", () => {
    const preferences = [{ districtCode: "DISTRICT", preferenceRank: 1 }];
    assert.equal(
        selectPreferredSeat(
            preferences,
            [seat("DISTRICT", "01", { groundFloorAccess: true })],
            true,
            false
        )?.seat.seatNumber,
        "01"
    );
    assert.equal(
        selectPreferredSeat(
            preferences,
            [seat("DISTRICT", "02", { scribeSupported: true })],
            false,
            true
        )?.seat.seatNumber,
        "02"
    );
});

test("chooses the same seat deterministically regardless of query result order", () => {
    const result = selectPreferredSeat(
        [{ districtCode: "DISTRICT", preferenceRank: 1 }],
        [seat("DISTRICT", "02"), seat("DISTRICT", "01")],
        false,
        false
    );

    assert.equal(result?.seat.seatNumber, "01");
});
