import { Worker, Job } from "bullmq";
import { logger } from "../core/utils/logger";
import { v4 as uuidv4 } from "uuid";
import { redisConnection } from "../core/config/redis";
import { ZAP_QUEUE_NAME } from "../core/queues/zapQueue";
import { agent } from "../engine/ExecutionAgent";

let worker: Worker | null = null;

/**
 * Start the BullMQ worker for Zap execution.
 * It dequeues jobs and hands them to the ExecutionAgent.
 */
export function startZapWorker(): void {
  logger.info("🔧 Zap BullMQ worker initializing...");

  worker = new Worker(
    ZAP_QUEUE_NAME,
    async (job: Job) => {
      const { zapId, payload, runId, traceId } = job.data;
      // Senior approach: hand off to the specialized Agent
      await agent.execute(zapId, payload, runId, traceId || uuidv4());
    },
    {
      connection: redisConnection,
      concurrency: 5,
    }
  );

  worker.on("completed", (job) => {
    logger.debug(`Job ${job.id} completed successfully`);
  });

  worker.on("failed", (job, err) => {
    logger.error(`Job ${job?.id} failed: ${err.message}`);
  });

  logger.info("🔧 Zap BullMQ worker started");
}

/**
 * Graceful shutdown.
 */
export async function stopZapWorker(): Promise<void> {
  if (worker) {
    await worker.close();
    worker = null;
  }
  logger.info("🔧 Zap BullMQ worker stopped");
}

/**
 * Legacy/Compat Enqueue Utility.
 * Bridges calls to the new BullMQ-backed ExecutionAgent.
 */
export async function enqueueZapRun(
  zapId: string,
  triggerPayload: Record<string, any>
): Promise<string> {
  // Delegate all logic (DB record creation + Redis enqueuing) to the Agent
  return await agent.enqueue({
    zapId,
    payload: triggerPayload,
    priority: "normal",
  });
}
