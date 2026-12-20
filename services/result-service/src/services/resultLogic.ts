export interface RankCandidate {
    applicationId: string;
    normalisedMarks: number;
    wrongAnswerCount: number;
    dateOfBirth: Date | string;
}

export interface RankedCandidate<T extends RankCandidate> {
    candidate: T;
    meritRank: number;
}

const dateValue = (value: Date | string) =>
    typeof value === "string" ? Date.parse(value) : value.getTime();

export const calculateNormalisedMarks = (
    rawMarks: number,
    shiftMean: number,
    shiftStandardDeviation: number,
    overallMean: number,
    overallStandardDeviation: number
) => {
    const values = [
        rawMarks,
        shiftMean,
        shiftStandardDeviation,
        overallMean,
        overallStandardDeviation
    ];
    if (!values.every(Number.isFinite)) {
        throw new Error("NORMALISATION_VALUES_MUST_BE_FINITE");
    }
    if (shiftStandardDeviation <= 0 || overallStandardDeviation <= 0) {
        throw new Error("NORMALISATION_STANDARD_DEVIATION_MUST_BE_POSITIVE");
    }

    const normalised =
        ((rawMarks - shiftMean) / shiftStandardDeviation) *
        overallStandardDeviation + overallMean;
    return Number(normalised.toFixed(2));
};

const compareCriteria = (left: RankCandidate, right: RankCandidate) => {
    if (left.normalisedMarks !== right.normalisedMarks) {
        return right.normalisedMarks - left.normalisedMarks;
    }
    if (left.wrongAnswerCount !== right.wrongAnswerCount) {
        return left.wrongAnswerCount - right.wrongAnswerCount;
    }
    return dateValue(left.dateOfBirth) - dateValue(right.dateOfBirth);
};

export const rankCandidates = <T extends RankCandidate>(
    candidates: readonly T[]
): RankedCandidate<T>[] => {
    for (const candidate of candidates) {
        if (
            !Number.isFinite(candidate.normalisedMarks) ||
            !Number.isInteger(candidate.wrongAnswerCount) ||
            candidate.wrongAnswerCount < 0 ||
            !Number.isFinite(dateValue(candidate.dateOfBirth))
        ) {
            throw new Error("INVALID_MERIT_RANK_INPUT");
        }
    }

    const ordered = [...candidates].sort((left, right) =>
        compareCriteria(left, right) ||
        left.applicationId.localeCompare(right.applicationId)
    );
    let meritRank = 0;
    return ordered.map((candidate, index) => {
        if (index === 0 || compareCriteria(candidate, ordered[index - 1]) !== 0) {
            meritRank = index + 1;
        }
        return { candidate, meritRank };
    });
};

export const isPublicationVisible = (
    publicationAt: Date,
    publishedAt: Date | null,
    now: Date
) =>
    publishedAt !== null &&
    publicationAt.getTime() <= now.getTime() &&
    publishedAt.getTime() <= now.getTime();

export const normalisationValuesMatch = (
    left: {
        examId: string;
        version: number;
        publicationAt: Date;
        overallMean: number;
        overallStandardDeviation: number;
        expectedResultCount: number;
        shifts: readonly {
            shiftId: string;
            shiftMean: number;
            shiftStandardDeviation: number;
        }[];
    },
    right: {
        examId: string;
        version: number;
        publicationAt: Date;
        overallMean: number;
        overallStandardDeviation: number;
        expectedResultCount: number;
        shifts: readonly {
            shiftId: string;
            shiftMean: number;
            shiftStandardDeviation: number;
        }[];
    }
) => {
    if (
        left.examId !== right.examId ||
        left.version !== right.version ||
        left.publicationAt.getTime() !== right.publicationAt.getTime() ||
        left.overallMean !== right.overallMean ||
        left.overallStandardDeviation !== right.overallStandardDeviation ||
        left.expectedResultCount !== right.expectedResultCount ||
        left.shifts.length !== right.shifts.length
    ) {
        return false;
    }
    const shifts = new Map(left.shifts.map((shift) => [shift.shiftId, shift]));
    return right.shifts.every((shift) => {
        const existing = shifts.get(shift.shiftId);
        return existing?.shiftMean === shift.shiftMean &&
            existing.shiftStandardDeviation === shift.shiftStandardDeviation;
    });
};
