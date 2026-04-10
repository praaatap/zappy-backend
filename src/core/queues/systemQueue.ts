import { Queue } from "bullmq";
import { redisConnection } from "../config/redis";
import { logger } from "../utils/logger";

export const SYSTEM_QUEUE_NAME = "system-jobs";

export const systemQueue = new Queue(SYSTEM_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 10000 },
  }
});

/**
 * Configure repeatable system jobs on startup.
 */
export async function scheduleSystemJobs() {
  logger.info("🕐 Scheduling system repeatable jobs (BullMQ)");

  // 1. Cleanup runs (Daily at midnight)
  await systemQueue.add("cleanup-zap-runs", { action: "cleanup" }, {
    repeat: { pattern: "0 0 * * *" },
    jobId: "system-cleanup",
  });

  // 2. Retry failed runs (Every hour)
  await systemQueue.add("retry-failed-runs", { action: "retry" }, {
    repeat: { pattern: "0 * * * *" },
    jobId: "system-retry",
  });

  logger.info("🕐 System repeatable jobs registered");
}
