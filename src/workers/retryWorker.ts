import { db } from "../core/config/db";
import { zapRuns } from "../db/schema";
import { eq, and, gt } from "drizzle-orm";
import { logger } from "../core/utils/logger";

const RETRY_INTERVAL_MS = 5 * 60 * 1000; // Check every 5 minutes
const MAX_RETRY_AGE_HOURS = 24;

let retryInterval: NodeJS.Timeout | null = null;

export function startRetryWorker(): void {
  logger.info("🔄 Retry worker started (interval: 5m)");
  
  retryInterval = setInterval(async () => {
    await performRetry();
  }, RETRY_INTERVAL_MS);

  // Run initial check
  performRetry().catch(err => logger.error("Initial retry check failed", { error: err.message }));
}

export function stopRetryWorker(): void {
  if (retryInterval) {
    clearInterval(retryInterval);
    retryInterval = null;
  }
  logger.info("🔄 Retry worker stopped");
}

async function performRetry(): Promise<void> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setHours(cutoffDate.getHours() - MAX_RETRY_AGE_HOURS);

    // Find runs that failed recently and HAVEN'T been manually handled (for now just any failed run in last 24h)
    // In a real system, we'd have a 'retry_count' column.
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
        .set({ 
          status: "pending", 
          errorMessage: null, 
          completedAt: null, 
          startedAt: new Date() // Reset start time for the next attempt
        })
        .where(eq(zapRuns.id, run.id));
    }

    logger.info(`🔄 Retry: successfully re-queued ${failedRuns.length} run(s)`);
  } catch (error: any) {
    logger.error("Retry worker error:", { error: error.message });
  }
}
