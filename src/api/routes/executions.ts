import { Router, Request, Response } from "express";
import { db } from "../../core/config/db";
import { zapRuns, zaps } from "../../db/schema";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler, logger } from "../middlewares/errorHandler";
import { eq, desc, inArray, and } from "drizzle-orm";
import { agent } from "../../engine/ExecutionAgent";
import { v4 as uuidv4 } from "uuid";

const router = Router();

// ─────────────────────────────────────────────
// GET /api/v1/executions — All user executions (paginated)
// ─────────────────────────────────────────────
router.get(
  "/",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const offset = parseInt(req.query.offset as string) || 0;
    const statusFilter = req.query.status as string | undefined;

    const userZaps = await db
      .select({ id: zaps.id, name: zaps.name })
      .from(zaps)
      .where(eq(zaps.userId, userId));

    if (userZaps.length === 0) {
      return res.json({ executions: [], total: 0, limit, offset });
    }

    const zapIds = userZaps.map((z) => z.id);
    const zapNameMap = Object.fromEntries(userZaps.map((z) => [z.id, z.name]));

    const query = db
      .select()
      .from(zapRuns)
      .where(
        statusFilter
          ? and(inArray(zapRuns.zapId, zapIds), eq(zapRuns.status, statusFilter))
          : inArray(zapRuns.zapId, zapIds)
      )
      .orderBy(desc(zapRuns.startedAt))
      .limit(limit)
      .offset(offset);

    const runs = await query;

    const enriched = runs.map((run) => ({
      ...run,
      zapName: zapNameMap[run.zapId] || "Unknown",
    }));

    res.json({ executions: enriched, total: enriched.length, limit, offset });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/executions/zap/:zapId — Runs for a specific zap
// ─────────────────────────────────────────────
router.get(
  "/zap/:zapId",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zapId = req.params["zapId"] as string;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);

    const [zap] = await db
      .select({ id: zaps.id, name: zaps.name })
      .from(zaps)
      .where(and(eq(zaps.id, zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) return res.status(404).json({ error: "Zap not found" });

    const runs = await db
      .select()
      .from(zapRuns)
      .where(eq(zapRuns.zapId, zapId))
      .orderBy(desc(zapRuns.startedAt))
      .limit(limit);

    res.json({ zapName: zap.name, executions: runs, total: runs.length });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/executions/:runId — Single run detail
// ─────────────────────────────────────────────
router.get(
  "/:runId",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const runId = req.params["runId"] as string;

    const [run] = await db
      .select()
      .from(zapRuns)
      .where(eq(zapRuns.id, runId))
      .limit(1);

    if (!run) return res.status(404).json({ error: "Execution not found" });

    const [zap] = await db
      .select({ id: zaps.id, name: zaps.name, userId: zaps.userId })
      .from(zaps)
      .where(and(eq(zaps.id, run.zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) return res.status(403).json({ error: "Access denied" });

    res.json({ execution: { ...run, zapName: zap.name } });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/executions/:runId/retry — Retry a failed run
// ─────────────────────────────────────────────
router.post(
  "/:runId/retry",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const runId = req.params["runId"] as string;

    const [run] = await db
      .select()
      .from(zapRuns)
      .where(eq(zapRuns.id, runId))
      .limit(1);

    if (!run) return res.status(404).json({ error: "Execution not found" });

    // Verify ownership
    const [zap] = await db
      .select({ id: zaps.id, status: zaps.status, userId: zaps.userId })
      .from(zaps)
      .where(and(eq(zaps.id, run.zapId), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) return res.status(403).json({ error: "Access denied" });

    if (run.status !== "failed") {
      return res.status(400).json({ error: `Can only retry failed runs. This run status: ${run.status}` });
    }

    if (zap.status !== "active") {
      return res.status(400).json({ error: "Zap must be active to retry. Toggle it first." });
    }

    logger.info(`Retrying run ${runId} for zap ${run.zapId}`);

    // Enqueue for background execution (Senior approach)
    const newRunId = await agent.enqueue({
      zapId: run.zapId,
      payload: (run.triggerPayload as Record<string, any>) || {},
      priority: "high",
      source: "retry",
    });

    res.json({
      message: "Retry queued for execution",
      originalRunId: runId,
      newRunId,
      status: "pending",
    });
  })
);

export default router;
