import { Queue } from "bullmq";
import { Redis } from "ioredis";

export const EVALUATION_QUEUE_NAME = "evaluation-sheet-scoring";

let redis: Redis | undefined;
let queue: Queue<{ answerSheetId: string }> | undefined;

export const getEvaluationQueue = () => {
    if (!queue) {
        const redisUrl = process.env.REDIS_URL;
        if (!redisUrl) throw new Error("REDIS_URL is not configured");
        redis = new Redis(redisUrl, { maxRetriesPerRequest: null });
        queue = new Queue(EVALUATION_QUEUE_NAME, {
            connection: redis,
            defaultJobOptions: {
                attempts: 5,
                backoff: { type: "exponential", delay: 2000 },
                removeOnComplete: false,
                removeOnFail: false
            }
        });
    }
    return queue;
};

export const closeEvaluationQueue = async () => {
    if (queue) await queue.close();
    queue = undefined;
    if (redis) await redis.quit();
    redis = undefined;
};
