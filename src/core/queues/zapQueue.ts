import { Queue } from "bullmq";
import { redisConnection } from "../config/redis";
import { logger } from "../utils/logger";

export const ZAP_QUEUE_NAME = "zap-execution";

// Initialize Queue
export const zapQueue = new Queue(ZAP_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000, // 5s, 10s, 20s...
    },
    removeOnComplete: { age: 24 * 3600 }, // Keep for 24h
    removeOnFail: { age: 7 * 24 * 3600 }, // Keep for 7 days
  },
});

/**
 * Enqueue a zap run with BullMQ.
 * This should eventually replace enqueueZapRun in workers/zapWorker.ts
 */
export async function enqueueZapJob(zapId: string, payload: Record<string, any>, runId: string) {
  try {
    await zapQueue.add(`zap-${zapId}-${runId}`, {
      zapId,
      payload,
      runId,
    });
    logger.info(`📦 Zap enqueued in BullMQ: ${zapId} (run: ${runId})`);
  } catch (error: any) {
    logger.error("Failed to enqueue BullMQ job:", { error: error.message });
    throw error;
  }
}
