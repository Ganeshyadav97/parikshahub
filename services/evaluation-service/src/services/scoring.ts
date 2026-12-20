export interface AnswerKeyQuestion {
    questionNumber: string;
    acceptedAnswers: readonly string[];
    isDropped: boolean;
}

export type CandidateResponses = Readonly<Record<string, string | null>>;

export interface AnswerBreakdown {
    questionNumber: string;
    selectedAnswer: string | null;
    outcome: "CORRECT" | "WRONG" | "BLANK" | "DROPPED";
    marks: number;
}

export interface ScoringResult {
    rawMarks: number;
    wrongAnswerCount: number;
    correctAnswerCount: number;
    blankAnswerCount: number;
    droppedQuestionCount: number;
    answerBreakdown: AnswerBreakdown[];
}

const normalize = (answer: string) => answer.trim().toLocaleUpperCase("en-US");

export const scoreAnswers = (
    questions: readonly AnswerKeyQuestion[],
    responses: CandidateResponses
): ScoringResult => {
    const questionNumbers = new Set(questions.map((question) =>
        question.questionNumber.trim()
    ));
    if (questionNumbers.size !== questions.length) {
        throw new Error("DUPLICATE_ANSWER_KEY_QUESTION");
    }

    const normalizedResponses = new Map<string, string | null>();
    for (const [questionNumber, answer] of Object.entries(responses)) {
        const normalizedQuestionNumber = questionNumber.trim();
        if (!questionNumbers.has(normalizedQuestionNumber)) {
            throw new Error(`UNKNOWN_ANSWER_QUESTION:${questionNumber}`);
        }
        if (answer !== null && typeof answer !== "string") {
            throw new Error(`INVALID_ANSWER_VALUE:${questionNumber}`);
        }
        if (normalizedResponses.has(normalizedQuestionNumber)) {
            throw new Error(`DUPLICATE_RESPONSE_QUESTION:${normalizedQuestionNumber}`);
        }
        normalizedResponses.set(normalizedQuestionNumber, answer);
    }

    let rawMarks = 0;
    let wrongAnswerCount = 0;
    let correctAnswerCount = 0;
    let blankAnswerCount = 0;
    let droppedQuestionCount = 0;

    const answerBreakdown = questions.map((question) => {
        const questionNumber = question.questionNumber.trim();
        const response = normalizedResponses.get(questionNumber);

        if (question.isDropped) {
            rawMarks += 1;
            droppedQuestionCount++;
            return {
                questionNumber,
                selectedAnswer: response?.trim() || null,
                outcome: "DROPPED" as const,
                marks: 1
            };
        }

        if (response === null || response === undefined || response.trim() === "") {
            blankAnswerCount++;
            return {
                questionNumber,
                selectedAnswer: null,
                outcome: "BLANK" as const,
                marks: 0
            };
        }

        const acceptedAnswers = new Set(
            question.acceptedAnswers.map(normalize)
        );
        if (acceptedAnswers.size === 0) {
            throw new Error(`ANSWER_KEY_HAS_NO_VALID_ANSWER:${questionNumber}`);
        }
        if (acceptedAnswers.has(normalize(response))) {
            rawMarks += 1;
            correctAnswerCount++;
            return {
                questionNumber,
                selectedAnswer: response.trim(),
                outcome: "CORRECT" as const,
                marks: 1
            };
        }

        rawMarks -= 0.25;
        wrongAnswerCount++;
        return {
            questionNumber,
            selectedAnswer: response.trim(),
            outcome: "WRONG" as const,
            marks: -0.25
        };
    });

    return {
        rawMarks: Number(rawMarks.toFixed(2)),
        wrongAnswerCount,
        correctAnswerCount,
        blankAnswerCount,
        droppedQuestionCount,
        answerBreakdown
    };
};
