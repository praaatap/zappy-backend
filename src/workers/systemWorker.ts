import { Worker, Job } from "bullmq";
import { db } from "../core/config/db";
import { zapRuns } from "../db/schema";
import { lt, and, eq, gt } from "drizzle-orm";
import { logger } from "../core/utils/logger";
import { redisConnection } from "../core/config/redis";
import { SYSTEM_QUEUE_NAME } from "../core/queues/systemQueue";

const RETENTION_DAYS = 30;

let worker: Worker | null = null;

// ─────────────────────────────────────────────
// Start System Worker
// ─────────────────────────────────────────────
export function startSystemWorker(): void {
  logger.info("🔧 System maintenance worker initializing...");

  worker = new Worker(
    SYSTEM_QUEUE_NAME,
    async (job: Job) => {
      const { action } = job.data;
      if (action === "cleanup") await performCleanup();
      if (action === "retry") await performRetry();
    },
    {
      connection: redisConnection,
      concurrency: 1,
    }
  );

  logger.info("🔧 System maintenance worker started");
}

// ─────────────────────────────────────────────
// Stop System Worker
// ─────────────────────────────────────────────
export async function stopSystemWorker(): Promise<void> {
  if (worker) {
    await worker.close();
    worker = null;
  }
}

// ─────────────────────────────────────────────
// Cleanup Logic
// ─────────────────────────────────────────────
async function performCleanup(): Promise<void> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - RETENTION_DAYS);

    logger.info(`🧹 Cleanup: deleting runs older than ${cutoffDate.toISOString()}`);

    const deleted = await db.delete(zapRuns)
      .where(lt(zapRuns.startedAt, cutoffDate))
      .returning({ id: zapRuns.id });

    logger.info(`🧹 Cleanup complete: deleted ${deleted.length} old run(s)`);
  } catch (error: any) {
    logger.error("Cleanup job failed:", { error: error.message });
  }
}

// ─────────────────────────────────────────────
// Retry Logic
// ─────────────────────────────────────────────
async function performRetry(): Promise<void> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setHours(cutoffDate.getHours() - 24);

    const failedRuns = await db.query.zapRuns.findMany({
      where: and(
        eq(zapRuns.status, "failed"),
        gt(zapRuns.startedAt, cutoffDate)
      ),
      limit: 10,
    });

    if (failedRuns.length === 0) return;

    logger.info(`🔄 Retry: re-queueing ${failedRuns.length} failed run(s)`);

    for (const run of failedRuns) {
      await db.update(zapRuns)
        .set({ status: "pending", errorMessage: null, completedAt: null, startedAt: new Date() })
        .where(eq(zapRuns.id, run.id));
    }
  } catch (error: any) {
     logger.error("Retry job failed:", { error: error.message });
  }
}
