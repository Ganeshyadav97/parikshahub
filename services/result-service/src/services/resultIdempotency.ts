export interface EvaluationIdentity {
    evaluationId: string;
    examId: string;
    shiftId: string;
    applicationId: string;
    candidateId: string;
    dateOfBirth: string;
    rawMarks: number;
    wrongAnswerCount: number;
    answerKeyVersion: number;
    occurredAt: string;
}

export const sameEvaluation = (
    left: EvaluationIdentity,
    right: EvaluationIdentity
) =>
    left.evaluationId === right.evaluationId &&
    left.examId === right.examId &&
    left.shiftId === right.shiftId &&
    left.applicationId === right.applicationId &&
    left.candidateId === right.candidateId &&
    new Date(left.dateOfBirth).getTime() === new Date(right.dateOfBirth).getTime() &&
    left.rawMarks === right.rawMarks &&
    left.wrongAnswerCount === right.wrongAnswerCount &&
    left.answerKeyVersion === right.answerKeyVersion &&
    new Date(left.occurredAt).getTime() === new Date(right.occurredAt).getTime();

export type EvaluationDisposition = "CREATE" | "DUPLICATE" | "CONFLICT";

export const getEvaluationDisposition = (
    existing: EvaluationIdentity | null,
    incoming: EvaluationIdentity
): EvaluationDisposition => {
    if (!existing) return "CREATE";
    return sameEvaluation(existing, incoming) ? "DUPLICATE" : "CONFLICT";
};

export type RevisionDisposition = "CREATE" | "DUPLICATE" | "CONFLICT";

export const getRevisionDisposition = (
    existing: { applicationId: string; reason: string } | null,
    applicationId: string,
    reason: string
): RevisionDisposition => {
    if (!existing) return "CREATE";
    return existing.applicationId === applicationId && existing.reason === reason
        ? "DUPLICATE"
        : "CONFLICT";
};
