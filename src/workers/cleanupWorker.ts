import { db } from "../core/config/db";
import { zapRuns } from "../db/schema";
import { lt } from "drizzle-orm";
import { logger } from "../core/utils/logger";

const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // once a day
const RETENTION_DAYS = 30;

let cleanupInterval: NodeJS.Timeout | null = null;

export function startCleanupWorker(): void {
  logger.info(`🧹 Cleanup worker started (retention: ${RETENTION_DAYS} days)`);
  
  cleanupInterval = setInterval(async () => {
    await performCleanup();
  }, CLEANUP_INTERVAL_MS);

  // Run once on startup
  performCleanup().catch(err => logger.error("Initial cleanup failed", { error: err.message }));
}

export function stopCleanupWorker(): void {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
  logger.info("🧹 Cleanup worker stopped");
}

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
    logger.error("Cleanup worker error:", { error: error.message });
  }
}
