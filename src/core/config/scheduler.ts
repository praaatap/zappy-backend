import { Queue } from "bullmq";
import { db } from "./db";
import { zaps, triggers } from "../../db/schema";
import { eq } from "drizzle-orm";
import { logger } from "../utils/logger";
import { redisConnection } from "./redis";
import { enqueueZapRun } from "../../workers/zapWorker";
import { PollingTrigger } from "../../triggers/PollingTrigger";

export const SCHEDULE_QUEUE_NAME = "zap-scheduler";

const schedulerQueue = new Queue(SCHEDULE_QUEUE_NAME, {
  connection: redisConnection,
});

/**
 * Start scheduler by syncing active scheduled zaps to BullMQ
 * and bootstrapping all polling triggers.
 */
export async function startScheduler(): Promise<void> {
  logger.info("🕐 BullMQ scheduler initializing...");

  // Clear existing repeatable jobs to avoid duplicates on restart
  const repeatableJobs = await schedulerQueue.getRepeatableJobs();
  for (const job of repeatableJobs) {
    await schedulerQueue.removeRepeatableByKey(job.key);
  }

  // Load all active schedule-triggered zaps from DB
  const activeZaps = await db.query.zaps.findMany({
    where: eq(zaps.status, "active"),
    with: { trigger: true },
  });

  let registered = 0;
  for (const zap of activeZaps) {
    if (zap.trigger?.type === "schedule") {
      const meta = zap.trigger.metadata as { expression?: string };
      if (meta?.expression) {
        await registerJob(zap.id, meta.expression);
        registered++;
      }
    }
  }

  logger.info(`🕐 Scheduler ready — ${registered} scheduled zap(s) registered in BullMQ`);

  // Bootstrap polling triggers (in-process timers)
  const pollingTriggers = await PollingTrigger.bootstrapAll();
  logger.info(`🔄 Polling triggers active: ${pollingTriggers.length}`);
}

/**
 * Register a repeatable job (called when zap is activated).
 */
export async function registerJob(zapId: string, expression: string): Promise<void> {
  // BullMQ uses standard cron or pattern
  // Note: BullMQ pattern uses 5 or 6 fields. We expect 5 fields min hour dom mon dow.
  try {
    await schedulerQueue.add(
      `schedule-${zapId}`,
      { zapId, type: "schedule" },
      {
        repeat: { pattern: expression },
        jobId: zapId, // Unique for this zap
      }
    );
    logger.info(`🕐 Cron job registered in BullMQ: Zap ${zapId} → "${expression}"`);
  } catch (error: any) {
    logger.error(`Failed to register BullMQ cron job for ${zapId}:`, { error: error.message });
  }
}

/**
 * Unregister (called when zap is paused or deleted).
 */
export async function unregisterJob(zapId: string): Promise<void> {
  try {
    const repeatableJobs = await schedulerQueue.getRepeatableJobs();
    const job = repeatableJobs.find((j) => j.id === zapId);
    if (job) {
      await schedulerQueue.removeRepeatableByKey(job.key);
      logger.info(`🕐 Cron job unregistered: Zap ${zapId}`);
    }
  } catch (error: any) {
    logger.error(`Failed to unregister BullMQ cron job for ${zapId}:`, { error: error.message });
  }

  // Also stop any polling trigger for this zap
  try {
    const pollingTrigger = await db.query.triggers.findFirst({
      where: eq(triggers.zapId, zapId),
    });
    if (pollingTrigger?.type === "polling") {
      await db
        .update(triggers)
        .set({ isActive: false })
        .where(eq(triggers.id, pollingTrigger.id));
      logger.info(`🔄 Polling trigger stopped for Zap ${zapId}`);
    }
  } catch (error: any) {
    logger.error(`Failed to stop polling trigger for ${zapId}:`, { error: error.message });
  }
}

/**
 * Stop scheduler (nothing much to do for BullMQ queue, as jobs are in Redis).
 */
export function stopScheduler(): void {
  logger.info("🕐 BullMQ scheduler service stopped");
}

/**
 * Initialize the Worker that handles these scheduled ticks.
 * This worker doesn't "execute" the zap directly, but enqueues it to the zapQueue.
 */
import { Worker } from "bullmq";

export function startSchedulerWorker() {
  const worker = new Worker(
    SCHEDULE_QUEUE_NAME,
    async (job) => {
      const { zapId } = job.data;
      logger.info(`🕐 Scheduler trigger fired for Zap: ${zapId}`);
      await enqueueZapRun(zapId, { _source: "schedule", _firedAt: new Date().toISOString() });
    },
    { connection: redisConnection }
  );
  
  worker.on("error", (err) => logger.error("Scheduler worker error:", err));
}
