export {
    createResultRevision,
    getPublicationRecipients,
    getPendingOutboxEvents,
    getPublishedResult,
    markOutboxEventPublished,
    processEvaluationCompleted,
    publishScheduledResults,
    recordOutboxPublishFailure,
    registerNormalisationVersion
} from "./services/result.service.js";
export {
    connectResultDatabase,
    disconnectResultDatabase
} from "./config/database.js";
export { evaluationCompletedEventSchema } from "./contracts/evaluationCompleted.js";
export type { EvaluationCompletedEvent } from "./contracts/evaluationCompleted.js";
