import { Router, Request, Response } from "express";
import { db } from "../../core/config/db";
import { webhookLogs, deadLetterQueue, zaps } from "../../db/schema";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler, logger } from "../middlewares/errorHandler";
import { eq, desc, and, ilike, gt, lt } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

const router = Router();

// ─────────────────────────────────────────────
// GET /api/v1/webhook-logs/:zapId — Webhook Inspector
// Returns paginated webhook delivery logs for a specific zap
// ─────────────────────────────────────────────
router.get(
  "/:zapId",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zapId = req.params["zapId"] as string;
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
    const offset = parseInt(req.query.offset as string) || 0;
    const statusFilter = req.query.status as "delivered" | "failed" | "pending" | undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;

    // Verify zap ownership
    const [zap] = await db
      .select({ id: zaps.id, name: zaps.name })
      .from(zaps)
      .where(and(eq(zaps.id, zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) {
      return res.status(404).json({ error: "Zap not found or access denied" });
    }

    // Build query with optional filters
    let baseCondition = eq(webhookLogs.zapId, zapId);

    if (statusFilter === "delivered") {
      baseCondition = and(baseCondition, eq(webhookLogs.delivered, true)) as any;
    } else if (statusFilter === "failed") {
      baseCondition = and(baseCondition, eq(webhookLogs.delivered, false), gt(webhookLogs.retryCount, 0)) as any;
    } else if (statusFilter === "pending") {
      baseCondition = and(baseCondition, eq(webhookLogs.delivered, false), eq(webhookLogs.retryCount, 0)) as any;
    }

    if (dateFrom) {
      baseCondition = and(baseCondition, gt(webhookLogs.createdAt, new Date(dateFrom))) as any;
    }
    if (dateTo) {
      baseCondition = and(baseCondition, lt(webhookLogs.createdAt, new Date(dateTo))) as any;
    }

    const logs = await db
      .select()
      .from(webhookLogs)
      .where(baseCondition)
      .orderBy(desc(webhookLogs.createdAt))
      .limit(limit)
      .offset(offset);

    // Get total count for pagination
    const totalCount = await db
      .select({ id: webhookLogs.id })
      .from(webhookLogs)
      .where(baseCondition);

    res.json({
      zapId: zap.id,
      zapName: zap.name,
      logs,
      total: totalCount.length,
      limit,
      offset,
    });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/webhook-logs/:zapId/:logId — Single webhook log detail
// ─────────────────────────────────────────────
router.get(
  "/:zapId/:logId",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zapId = req.params["zapId"] as string;
    const logId = req.params["logId"] as string;

    // Verify zap ownership
    const [zap] = await db
      .select({ id: zaps.id })
      .from(zaps)
      .where(and(eq(zaps.id, zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) {
      return res.status(404).json({ error: "Zap not found or access denied" });
    }

    const [log] = await db
      .select()
      .from(webhookLogs)
      .where(and(eq(webhookLogs.id, logId), eq(webhookLogs.zapId, zapId)))
      .limit(1);

    if (!log) {
      return res.status(404).json({ error: "Webhook log not found" });
    }

    res.json({ log });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/webhook-logs/:zapId/:logId/retry — Retry a failed webhook delivery
// ─────────────────────────────────────────────
router.post(
  "/:zapId/:logId/retry",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zapId = req.params["zapId"] as string;
    const logId = req.params["logId"] as string;

    // Verify zap ownership
    const [zap] = await db
      .select({ id: zaps.id, status: zaps.status })
      .from(zaps)
      .where(and(eq(zaps.id, zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) {
      return res.status(404).json({ error: "Zap not found or access denied" });
    }

    const [log] = await db
      .select()
      .from(webhookLogs)
      .where(and(eq(webhookLogs.id, logId), eq(webhookLogs.zapId, zapId)))
      .limit(1);

    if (!log) {
      return res.status(404).json({ error: "Webhook log not found" });
    }

    if (log.delivered) {
      return res.status(400).json({ error: "Webhook was already delivered successfully" });
    }

    logger.info(`Retrying webhook delivery ${logId} for Zap ${zapId}`);

    // Move to DLQ if retry count exceeds threshold
    if (log.retryCount >= 3) {
      await db.insert(deadLetterQueue).values({
        id: uuidv4(),
        originalRunId: logId,
        zapId,
        payload: log.payload as Record<string, any>,
        error: log.errorMessage || "Max retries exceeded",
        retryCount: log.retryCount,
        maxRetries: 3,
        status: "pending",
      });

      await db
        .update(webhookLogs)
        .set({
          errorMessage: "Moved to dead letter queue",
          retryCount: log.retryCount + 1,
        })
        .where(eq(webhookLogs.id, logId));

      return res.json({
        message: "Webhook moved to dead letter queue for manual inspection",
        logId,
        status: "dlq",
      });
    }

    // Increment retry count and reset delivery status
    await db
      .update(webhookLogs)
      .set({
        retryCount: log.retryCount + 1,
        delivered: false,
        deliveredAt: null,
        errorMessage: null,
      })
      .where(eq(webhookLogs.id, logId));

    // Re-enqueue the zap run
    const { agent } = await import("../../engine/ExecutionAgent");
    await agent.enqueue({
      zapId,
      payload: (log.payload as Record<string, any>) || {},
      priority: "high",
      source: "webhook_retry",
    });

    res.json({
      message: "Webhook delivery retry queued",
      logId,
      retryCount: log.retryCount + 1,
      status: "pending",
    });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/webhook-logs/:zapId/stats — Webhook delivery statistics
// ─────────────────────────────────────────────
router.get(
  "/:zapId/stats",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zapId = req.params["zapId"] as string;

    // Verify zap ownership
    const [zap] = await db
      .select({ id: zaps.id, name: zaps.name })
      .from(zaps)
      .where(and(eq(zaps.id, zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) {
      return res.status(404).json({ error: "Zap not found or access denied" });
    }

    const allLogs = await db
      .select()
      .from(webhookLogs)
      .where(eq(webhookLogs.zapId, zapId));

    const delivered = allLogs.filter((l) => l.delivered).length;
    const failed = allLogs.filter((l) => !l.delivered && (l.retryCount ?? 0) > 0).length;
    const pending = allLogs.filter((l) => !l.delivered && (l.retryCount ?? 0) === 0).length;

    // Calculate average delivery time
    const deliveredLogs = allLogs.filter(
      (l) => l.delivered && l.deliveredAt && l.createdAt
    );
    const avgDeliveryMs =
      deliveredLogs.length > 0
        ? Math.round(
            deliveredLogs.reduce(
              (sum, l) => sum + (l.deliveredAt!.getTime() - l.createdAt!.getTime()),
              0
            ) / deliveredLogs.length
          )
        : 0;

    res.json({
      zapId: zap.id,
      zapName: zap.name,
      stats: {
        total: allLogs.length,
        delivered,
        failed,
        pending,
        successRate: allLogs.length > 0 ? Math.round((delivered / allLogs.length) * 100) : 0,
        avgDeliveryMs,
      },
    });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/webhook-logs/:zapId/dlq — Dead letter queue entries for a zap
// ─────────────────────────────────────────────
router.get(
  "/:zapId/dlq",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zapId = req.params["zapId"] as string;
    const statusFilter = req.query.status as "pending" | "resolved" | "discarded" | undefined;

    // Verify zap ownership
    const [zap] = await db
      .select({ id: zaps.id })
      .from(zaps)
      .where(and(eq(zaps.id, zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) {
      return res.status(404).json({ error: "Zap not found or access denied" });
    }

    let baseCondition = eq(deadLetterQueue.zapId, zapId);
    if (statusFilter) {
      baseCondition = and(baseCondition, eq(deadLetterQueue.status, statusFilter)) as any;
    }

    const dlqEntries = await db
      .select()
      .from(deadLetterQueue)
      .where(baseCondition)
      .orderBy(desc(deadLetterQueue.createdAt))
      .limit(50);

    res.json({
      zapId,
      deadLetterQueue: dlqEntries,
      total: dlqEntries.length,
    });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/webhook-logs/:zapId/dlq/:dlqId/resolve — Mark a DLQ entry as resolved
// ─────────────────────────────────────────────
router.post(
  "/:zapId/dlq/:dlqId/resolve",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zapId = req.params["zapId"] as string;
    const dlqId = req.params["dlqId"] as string;

    // Verify zap ownership
    const [zap] = await db
      .select({ id: zaps.id })
      .from(zaps)
      .where(and(eq(zaps.id, zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) {
      return res.status(404).json({ error: "Zap not found or access denied" });
    }

    const [dlqEntry] = await db
      .select()
      .from(deadLetterQueue)
      .where(and(eq(deadLetterQueue.id, dlqId), eq(deadLetterQueue.zapId, zapId)))
      .limit(1);

    if (!dlqEntry) {
      return res.status(404).json({ error: "DLQ entry not found" });
    }

    await db
      .update(deadLetterQueue)
      .set({
        status: "resolved",
        resolvedAt: new Date(),
      })
      .where(eq(deadLetterQueue.id, dlqId));

    // Re-enqueue the payload
    const { agent } = await import("../../engine/ExecutionAgent");
    await agent.enqueue({
      zapId,
      payload: (dlqEntry.payload as Record<string, any>) || {},
      priority: "high",
      source: "dlq_retry",
    });

    logger.info(`DLQ entry ${dlqId} resolved and re-enqueued for Zap ${zapId}`);

    res.json({
      message: "DLQ entry resolved and re-enqueued",
      dlqId,
      status: "resolved",
    });
  })
);

// ─────────────────────────────────────────────
// DELETE /api/v1/webhook-logs/:zapId/dlq/:dlqId — Discard a DLQ entry
// ─────────────────────────────────────────────
router.delete(
  "/:zapId/dlq/:dlqId",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zapId = req.params["zapId"] as string;
    const dlqId = req.params["dlqId"] as string;

    // Verify zap ownership
    const [zap] = await db
      .select({ id: zaps.id })
      .from(zaps)
      .where(and(eq(zaps.id, zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) {
      return res.status(404).json({ error: "Zap not found or access denied" });
    }

    await db
      .update(deadLetterQueue)
      .set({ status: "discarded", resolvedAt: new Date() })
      .where(and(eq(deadLetterQueue.id, dlqId), eq(deadLetterQueue.zapId, zapId)));

    logger.info(`DLQ entry ${dlqId} discarded for Zap ${zapId}`);

    res.json({ message: "DLQ entry discarded", dlqId, status: "discarded" });
  })
);

export default router;
