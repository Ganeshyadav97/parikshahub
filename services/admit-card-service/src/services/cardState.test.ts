import assert from "node:assert/strict";
import { test } from "node:test";
import { allocationEventDisposition, canVerifyCard } from "./cardState.js";

test("duplicate allocation event resumes unfinished work and skips completed cards", () => {
    assert.equal(
        allocationEventDisposition({ status: "PROCESSING" }, null, null, new Date()),
        "RESUME"
    );
    assert.equal(
        allocationEventDisposition({ status: "READY" }, null, null, new Date()),
        "SKIP"
    );
});

test("a revocation newer than the assignment prevents card generation", () => {
    assert.equal(
        allocationEventDisposition(
            null,
            null,
            new Date("2026-12-20T10:00:00.000Z"),
            new Date("2026-12-20T09:00:00.000Z")
        ),
        "REVOKED"
    );
});

test("revoked cards cannot pass public QR verification", () => {
    assert.equal(canVerifyCard("REVOKED"), false);
    assert.equal(canVerifyCard("READY"), true);
});
