import test from "node:test";
import assert from "node:assert/strict";
import { canAccessNotificationCandidate } from "../services/candidateAccess.js";

test("notification history authorization is scoped to the token candidate", () => {
    assert.equal(
        canAccessNotificationCandidate("candidate-1", "candidate-1"),
        true
    );
    assert.equal(
        canAccessNotificationCandidate("candidate-1", "candidate-2"),
        false
    );
});
