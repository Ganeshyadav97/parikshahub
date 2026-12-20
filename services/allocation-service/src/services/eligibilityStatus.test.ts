import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveEligibilityStatus } from "./eligibilityStatus.js";

test("payment success makes an application eligible", () => {
    assert.equal(resolveEligibilityStatus([{
        eventId: "1",
        eventType: "payment.succeeded",
        eventAt: new Date("2026-01-01T00:00:00.000Z")
    }]), "PAID");
});

test("pending eligibility remains pending and failed payment is ineligible", () => {
    assert.equal(resolveEligibilityStatus([]), "PENDING");
    assert.equal(resolveEligibilityStatus([{
        eventId: "failure",
        eventType: "payment.failed",
        eventAt: new Date("2026-01-01T00:00:00.000Z")
    }]), "INELIGIBLE");
});

test("a later failure or refund invalidates an earlier successful payment", () => {
    const events = [
        {
            eventId: "payment",
            eventType: "payment.succeeded" as const,
            eventAt: new Date("2026-01-01T00:00:00.000Z")
        },
        {
            eventId: "refund",
            eventType: "payment.refunded" as const,
            eventAt: new Date("2026-01-02T00:00:00.000Z")
        }
    ];

    assert.equal(resolveEligibilityStatus(events), "INELIGIBLE");
    assert.equal(resolveEligibilityStatus([...events].reverse()), "INELIGIBLE");
});

test("waiver approval permits allocation unless a later waiver decision rejects it", () => {
    const approval = {
        eventId: "approval",
        eventType: "fee_waiver.approved" as const,
        eventAt: new Date("2026-01-01T00:00:00.000Z")
    };
    const rejection = {
        eventId: "rejection",
        eventType: "fee_waiver.rejected" as const,
        eventAt: new Date("2026-01-02T00:00:00.000Z")
    };

    assert.equal(resolveEligibilityStatus([approval]), "WAIVED");
    assert.equal(resolveEligibilityStatus([approval, rejection]), "INELIGIBLE");
});

test("an approved waiver remains eligible despite a failed payment", () => {
    assert.equal(resolveEligibilityStatus([
        {
            eventId: "approval",
            eventType: "fee_waiver.approved",
            eventAt: new Date("2026-01-01T00:00:00.000Z")
        },
        {
            eventId: "failure",
            eventType: "payment.failed",
            eventAt: new Date("2026-01-02T00:00:00.000Z")
        }
    ]), "WAIVED");
});

test("events with identical timestamps resolve consistently with refund taking precedence", () => {
    const eventAt = new Date("2026-01-01T00:00:00.000Z");
    assert.equal(resolveEligibilityStatus([
        { eventId: "paid", eventType: "payment.succeeded", eventAt },
        { eventId: "refund", eventType: "payment.refunded", eventAt }
    ]), "INELIGIBLE");
});
