import assert from "node:assert/strict";
import { test } from "node:test";
import { scoreAnswers } from "./scoring.js";

const question = (
    questionNumber: string,
    acceptedAnswers: string[],
    isDropped = false
) => ({ questionNumber, acceptedAnswers, isDropped });

test("correct answers earn one mark and matching is case-insensitive", () => {
    const result = scoreAnswers(
        [question("1", ["A"])],
        { "1": " a " }
    );

    assert.equal(result.rawMarks, 1);
    assert.equal(result.correctAnswerCount, 1);
    assert.equal(result.wrongAnswerCount, 0);
});

test("wrong answers lose one quarter mark and increase the wrong count", () => {
    const result = scoreAnswers(
        [question("1", ["A"])],
        { "1": "B" }
    );

    assert.equal(result.rawMarks, -0.25);
    assert.equal(result.wrongAnswerCount, 1);
});

test("blank and missing answers earn zero without counting as wrong", () => {
    const result = scoreAnswers(
        [question("1", ["A"]), question("2", ["B"])],
        { "1": "  " }
    );

    assert.equal(result.rawMarks, 0);
    assert.equal(result.blankAnswerCount, 2);
    assert.equal(result.wrongAnswerCount, 0);
});

test("every accepted answer option is treated as correct", () => {
    const result = scoreAnswers(
        [question("1", ["B", "D"])],
        { "1": "d" }
    );

    assert.equal(result.rawMarks, 1);
    assert.equal(result.correctAnswerCount, 1);
});

test("dropped questions give one mark regardless of the candidate response", () => {
    const result = scoreAnswers(
        [question("1", [], true), question("2", [], true)],
        { "1": "incorrect" }
    );

    assert.equal(result.rawMarks, 2);
    assert.equal(result.droppedQuestionCount, 2);
    assert.equal(result.wrongAnswerCount, 0);
    assert.deepEqual(result.answerBreakdown.map((item) => item.outcome), [
        "DROPPED",
        "DROPPED"
    ]);
});

test("answers for questions absent from the answer key are rejected", () => {
    assert.throws(
        () => scoreAnswers([question("1", ["A"])], { "2": "A" }),
        /UNKNOWN_ANSWER_QUESTION/
    );
});
