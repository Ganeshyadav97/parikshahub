import test from "node:test";
import assert from "node:assert/strict";
import {
    getEventFailureDisposition,
    getEventRetryDelayMs
} from "./retryPolicy.js";

test("event failures retry exponentially and dead-letter when retries are exhausted", () => {
    assert.equal(getEventFailureDisposition(false, 0, 3), "RETRY");
    assert.equal(getEventFailureDisposition(false, 2, 3), "RETRY");
    assert.equal(getEventFailureDisposition(false, 3, 3), "DEAD_LETTER");
    assert.equal(getEventFailureDisposition(true, 0, 3), "DEAD_LETTER");
    assert.equal(getEventRetryDelayMs(0), 5000);
    assert.equal(getEventRetryDelayMs(1), 10000);
    assert.equal(getEventRetryDelayMs(2), 20000);
    assert.equal(getEventRetryDelayMs(20), 300000);
});

test("event retry delay rejects invalid policy inputs", () => {
    assert.throws(() => getEventRetryDelayMs(-1), /INVALID_EVENT_RETRY_POLICY/);
});
