import test from "node:test";
import assert from "node:assert/strict";
import {
    getEventDisposition,
    isRecoverableNotification,
    notificationDeliveryKey,
    shouldRetryNotification,
    stableEventFingerprint
} from "./notificationLogic.js";
import { parseNotificationEvent } from "../contracts/events.js";

const event = parseNotificationEvent({
    eventId: "11111111-1111-4111-8111-111111111111",
    eventType: "candidate.registered",
    occurredAt: "2026-01-01T10:00:00.000Z",
    data: {
        candidateId: "22222222-2222-4222-8222-222222222222",
        fullName: "Asha Candidate",
        email: "asha@example.test",
        registeredAt: "2026-01-01T10:00:00.000Z"
    }
});

test("duplicate event fingerprint is idempotent and changed content conflicts", () => {
    const fingerprint = stableEventFingerprint(event);

    assert.equal(
        getEventDisposition(
            { eventType: event.eventType, fingerprint },
            event.eventType,
            fingerprint
        ),
        "DUPLICATE"
    );
    assert.equal(
        getEventDisposition(
            { eventType: event.eventType, fingerprint },
            event.eventType,
            `${fingerprint} changed`
        ),
        "CONFLICT"
    );
    assert.equal(getEventDisposition(null, event.eventType, fingerprint), "CREATE");
});

test("delivery idempotency key is unique per event, candidate, and channel", () => {
    const email = notificationDeliveryKey("event-1", "candidate-1", "EMAIL");

    assert.equal(email, notificationDeliveryKey("event-1", "candidate-1", "EMAIL"));
    assert.notEqual(email, notificationDeliveryKey("event-1", "candidate-2", "EMAIL"));
    assert.notEqual(email, notificationDeliveryKey("event-1", "candidate-1", "SMS"));
});

test("delivery retry policy stops at the configured maximum", () => {
    assert.equal(shouldRetryNotification(1, 3), true);
    assert.equal(shouldRetryNotification(2, 3), true);
    assert.equal(shouldRetryNotification(3, 3), false);
    assert.equal(shouldRetryNotification(0, 3), false);
});

test("pending and processing notifications are recoverable after worker restarts", () => {
    assert.equal(isRecoverableNotification("PENDING"), true);
    assert.equal(isRecoverableNotification("PROCESSING"), true);
    assert.equal(isRecoverableNotification("SENT"), false);
    assert.equal(isRecoverableNotification("FAILED"), false);
});
