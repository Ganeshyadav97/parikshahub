import assert from "node:assert/strict";
import { test } from "node:test";
import { createShiftSchema, setCapacitySchema } from "./exam.validator.js";

test("centre accessibility seats cannot exceed shift capacity", () => {
    const result = setCapacitySchema.safeParse({
        centreId: "e5029b40-97d7-4a46-9840-ddb5d946386a",
        shiftId: "d3ff0b2a-ffde-4e51-95be-aef82e2d870d",
        seatCapacity: 10,
        groundFloorSeats: 11,
        scribeSupportedSeats: 4
    });

    assert.equal(result.success, false);
});

test("shift end time must be later than start time", () => {
    const result = createShiftSchema.safeParse({
        shiftCode: "MORNING",
        examDate: "2026-12-20T00:00:00.000Z",
        startTime: "10:00",
        endTime: "10:00"
    });

    assert.equal(result.success, false);
});

test("adjacent shift time fields are valid", () => {
    const result = createShiftSchema.safeParse({
        shiftCode: "MORNING",
        examDate: "2026-12-20T00:00:00.000Z",
        startTime: "09:00",
        endTime: "12:00"
    });

    assert.equal(result.success, true);
});
