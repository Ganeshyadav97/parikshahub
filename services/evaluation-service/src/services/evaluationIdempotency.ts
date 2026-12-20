export interface IdempotentEvaluation<T> {
    result: T;
    duplicate: boolean;
}

export const processEvaluationIdempotently = async <T>(
    findExisting: () => Promise<T | null>,
    process: () => Promise<T>,
    isUniqueConflict: (error: unknown) => boolean
): Promise<IdempotentEvaluation<T>> => {
    const existing = await findExisting();
    if (existing) return { result: existing, duplicate: true };

    try {
        return { result: await process(), duplicate: false };
    } catch (error) {
        if (!isUniqueConflict(error)) throw error;
        const concurrentResult = await findExisting();
        if (concurrentResult) {
            return { result: concurrentResult, duplicate: true };
        }
        throw error;
    }
};
