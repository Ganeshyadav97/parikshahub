import test from "node:test";
import assert from "node:assert/strict";
import {
    calculateNormalisedMarks,
    isPublicationVisible,
    rankCandidates
} from "./resultLogic.js";

test("normalises using shift and overall statistics and rounds to two decimals", () => {
    assert.equal(calculateNormalisedMarks(83, 80, 10, 70, 5), 71.5);
    assert.equal(calculateNormalisedMarks(81.234, 80, 10, 70, 5), 70.62);
});

test("rejects zero or invalid standard deviations", () => {
    assert.throws(
        () => calculateNormalisedMarks(80, 80, 0, 70, 5),
        /NORMALISATION_STANDARD_DEVIATION_MUST_BE_POSITIVE/
    );
});

test("ranks by normalised marks, wrong answers, then earlier birth date", () => {
    const ranked = rankCandidates([
        {
            applicationId: "app-c",
            normalisedMarks: 80,
            wrongAnswerCount: 1,
            dateOfBirth: "2000-01-01"
        },
        {
            applicationId: "app-b",
            normalisedMarks: 80,
            wrongAnswerCount: 0,
            dateOfBirth: "2001-01-01"
        },
        {
            applicationId: "app-a",
            normalisedMarks: 80,
            wrongAnswerCount: 0,
            dateOfBirth: "1999-01-01"
        },
        {
            applicationId: "app-d",
            normalisedMarks: 82,
            wrongAnswerCount: 9,
            dateOfBirth: "2002-01-01"
        }
    ]);

    assert.deepEqual(
        ranked.map(({ candidate, meritRank }) => [candidate.applicationId, meritRank]),
        [["app-d", 1], ["app-a", 2], ["app-b", 3], ["app-c", 4]]
    );
});

test("exact tie-break matches share merit rank", () => {
    const ranked = rankCandidates([
        {
            applicationId: "app-b",
            normalisedMarks: 75,
            wrongAnswerCount: 2,
            dateOfBirth: "2000-01-01"
        },
        {
            applicationId: "app-a",
            normalisedMarks: 75,
            wrongAnswerCount: 2,
            dateOfBirth: "2000-01-01"
        },
        {
            applicationId: "app-c",
            normalisedMarks: 74,
            wrongAnswerCount: 0,
            dateOfBirth: "1990-01-01"
        }
    ]);

    assert.deepEqual(ranked.map(({ meritRank }) => meritRank), [1, 1, 3]);
});

test("scheduled results are visible only at or after publication time", () => {
    const publicationAt = new Date("2026-12-20T12:00:00.000Z");
    const publishedAt = new Date("2026-12-20T12:00:00.000Z");

    assert.equal(
        isPublicationVisible(
            publicationAt,
            publishedAt,
            new Date("2026-12-20T11:59:59.999Z")
        ),
        false
    );
    assert.equal(
        isPublicationVisible(publicationAt, publishedAt, publicationAt),
        true
    );
    assert.equal(isPublicationVisible(publicationAt, null, publicationAt), false);
});
