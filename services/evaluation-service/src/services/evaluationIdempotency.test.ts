import assert from "node:assert/strict";
import { test } from "node:test";
import { processEvaluationIdempotently } from "./evaluationIdempotency.js";

test("duplicate sheet jobs return the stored result without scoring again", async () => {
    let storedResult: { rawMarks: number } | null = null;
    let scoreCalls = 0;
    const findExisting = async () => storedResult;
    const process = async () => {
        scoreCalls++;
        storedResult = { rawMarks: 0.75 };
        return storedResult;
    };
    const isUniqueConflict = (error: unknown) =>
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002";

    const first = await processEvaluationIdempotently(
        findExisting,
        process,
        isUniqueConflict
    );
    const duplicate = await processEvaluationIdempotently(
        findExisting,
        process,
        isUniqueConflict
    );

    assert.equal(first.duplicate, false);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.result.rawMarks, 0.75);
    assert.equal(scoreCalls, 1);
});
