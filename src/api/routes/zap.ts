import { Router, Request, Response } from "express";
import { db } from "../../core/config/db";
import { zaps, triggers, actions, zapRuns } from "../../db/schema";
import { authMiddleware, optionalAuthMiddleware } from "../middlewares/auth";
import { asyncHandler, logger } from "../middlewares/errorHandler";
import { eq, and } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { agent } from "../../engine/ExecutionAgent";
import crypto from "crypto";

const router = Router();

// ─────────────────────────────────────────────
// POST /api/v1/zap — Create a zap (legacy-compatible endpoint)
// ─────────────────────────────────────────────
router.post(
  "/",
  optionalAuthMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const { triggerId, actions: initialActions, name } = req.body;
    const userId = (req as any).userId || "guest";

    const zapId = uuidv4();
    const webhookSecret = crypto.randomBytes(24).toString("hex");

    await db.transaction(async (tx) => {
      await tx.insert(zaps).values({
        id: zapId,
        name: name || "Untitled Zap",
        userId,
        status: "active",
        webhookSecret,
      });

      await tx.insert(triggers).values({
        id: uuidv4(),
        zapId,
        type: triggerId || "webhook",
        metadata: {},
      });

      if (Array.isArray(initialActions)) {
        for (let i = 0; i < initialActions.length; i++) {
          await tx.insert(actions).values({
            id: uuidv4(),
            zapId,
            type: initialActions[i].actionId || initialActions[i].type || "http",
            metadata: initialActions[i].metadata || {},
            sortingOrder: i,
          });
        }
      }
    });

    res.status(201).json({
      id: zapId,
      webhookSecret,
      webhookUrl: `${process.env.BASE_URL || "http://localhost:5000"}/api/v1/webhooks/trigger/${zapId}`,
    });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/zap — Get all zaps (legacy)
// ─────────────────────────────────────────────
router.get(
  "/",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const userZaps = await db.query.zaps.findMany({
      where: eq(zaps.userId, userId),
      with: { trigger: true, actions: true },
    });
    res.json({ zaps: userZaps });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/zap/:id — Get single zap
// ─────────────────────────────────────────────
router.get(
  "/:id",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const zap = await db.query.zaps.findFirst({
      where: and(eq(zaps.id, req.params.id as string), eq(zaps.userId, userId)),
      with: { trigger: true, actions: true },
    });
    if (!zap) return res.status(404).json({ error: "Not found" });
    res.json({ zap });
  })
);

// ─────────────────────────────────────────────
// PATCH /api/v1/zap/:id/toggle — Toggle active/paused
// ─────────────────────────────────────────────
router.patch(
  "/:id/toggle",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const id = req.params["id"] as string;

    const [zap] = await db
      .select()
      .from(zaps)
      .where(and(eq(zaps.id, id as string), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) return res.status(404).json({ error: "Zap not found" });

    const newStatus = zap.status === "active" ? "paused" : "active";

    const [updated] = await db
      .update(zaps)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(eq(zaps.id, id as string))
      .returning({ id: zaps.id, status: zaps.status });

    logger.info(`Zap ${id} toggled to ${newStatus}`);
    res.json({ id: updated.id, status: updated.status });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/zap/:id/run — Manually trigger a zap
// ─────────────────────────────────────────────
router.post(
  "/:id/run",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const id = req.params["id"] as string;
    const payload = req.body || {};

    const [zap] = await db
      .select()
      .from(zaps)
      .where(and(eq(zaps.id, id as string), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) return res.status(404).json({ error: "Zap not found" });

    if (zap.status !== "active") {
      return res.status(400).json({ error: "Zap must be active to run. Toggle it first." });
    }

    const traceId = uuidv4();
    logger.info(`Manual run triggered for Zap: ${id} by user: ${userId}`, { traceId });

    // Enqueue with High priority for manual triggers (Senior DX)
    const jobId = await agent.enqueue({
      zapId: id,
      payload: { ...payload, _manual: true, _triggeredBy: userId },
      traceId,
      priority: "high",
      source: "manual",
    });

    res.status(202).json({
      message: "Zap manual run accepted and queued",
      jobId,
      traceId,
      status: "queued",
    });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/zap/:id/regenerate-secret — Rotate webhook secret
// ─────────────────────────────────────────────
router.post(
  "/:id/regenerate-secret",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { id } = req.params;

    const [zap] = await db
      .select()
      .from(zaps)
      .where(and(eq(zaps.id, id as string), eq(zaps.userId, userId)))
      .limit(1);

    if (!zap) return res.status(404).json({ error: "Zap not found" });

    const newSecret = crypto.randomBytes(24).toString("hex");

    await db
      .update(zaps)
      .set({ webhookSecret: newSecret, updatedAt: new Date() })
      .where(eq(zaps.id, id as string));

    res.json({
      webhookSecret: newSecret,
      webhookUrl: `${process.env.BASE_URL || "http://localhost:5000"}/api/v1/webhooks/trigger/${id}`,
    });
  })
);

export default router;
