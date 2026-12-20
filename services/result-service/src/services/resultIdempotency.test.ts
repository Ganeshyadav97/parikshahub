import test from "node:test";
import assert from "node:assert/strict";
import {
    getEvaluationDisposition,
    getRevisionDisposition,
    sameEvaluation,
    type EvaluationIdentity
} from "./resultIdempotency.js";

const evaluation: EvaluationIdentity = {
    evaluationId: "evaluation-1",
    examId: "exam-1",
    shiftId: "shift-1",
    applicationId: "application-1",
    candidateId: "candidate-1",
    dateOfBirth: "2000-01-01T00:00:00.000Z",
    rawMarks: 80,
    wrongAnswerCount: 4,
    answerKeyVersion: 2,
    occurredAt: "2026-12-20T10:00:00.000Z"
};

test("duplicate evaluation events with the same evaluation data are idempotent", () => {
    assert.equal(sameEvaluation(evaluation, { ...evaluation }), true);
    assert.equal(sameEvaluation(evaluation, { ...evaluation, rawMarks: 81 }), false);
    assert.equal(
        getEvaluationDisposition(evaluation, { ...evaluation }),
        "DUPLICATE"
    );
    assert.equal(
        getEvaluationDisposition(evaluation, { ...evaluation, rawMarks: 81 }),
        "CONFLICT"
    );
    assert.equal(getEvaluationDisposition(null, evaluation), "CREATE");
});

test("revision requests require a stable reason and reject conflicting replays", () => {
    assert.equal(getRevisionDisposition(null, "application-1", "Scoring correction"), "CREATE");
    assert.equal(
        getRevisionDisposition(
            { applicationId: "application-1", reason: "Scoring correction" },
            "application-1",
            "Scoring correction"
        ),
        "DUPLICATE"
    );
    assert.equal(
        getRevisionDisposition(
            { applicationId: "application-1", reason: "Scoring correction" },
            "application-1",
            "Different reason"
        ),
        "CONFLICT"
    );
});
