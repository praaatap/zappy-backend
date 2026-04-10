import { Router, Request, Response } from "express";
import { db } from "../../core/config/db";
import { zaps, actions, triggers } from "../../db/schema";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler, logger } from "../middlewares/errorHandler";
import { eq, and, inArray } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { successResponse } from "../../core/utils/response";

const router = Router();

// ─────────────────────────────────────────────
// POST /api/v1/workflows/bulk/toggle
// ─────────────────────────────────────────────
router.post(
  "/bulk/toggle",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { zapIds, action } = req.body; // action: "activate" | "pause"

    if (!zapIds || !Array.isArray(zapIds)) {
      return res.status(400).json({ error: "zapIds array is required" });
    }

    const newStatus = action === "activate" ? "active" : "paused";

    const updated = await db
      .update(zaps)
      .set({ status: newStatus, updatedAt: new Date() })
      .where(and(inArray(zaps.id, zapIds), eq(zaps.userId, userId)))
      .returning({ id: zaps.id, status: zaps.status });

    logger.info(`Bulk toggle: ${updated.length} zaps set to ${newStatus}`, { userId });
    return successResponse(res, { toggled: updated, count: updated.length });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/workflows/bulk/delete
// ─────────────────────────────────────────────
router.post(
  "/bulk/delete",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { zapIds } = req.body;

    if (!zapIds || !Array.isArray(zapIds)) {
      return res.status(400).json({ error: "zapIds array is required" });
    }

    const deleted = await db
      .delete(zaps)
      .where(and(inArray(zaps.id, zapIds), eq(zaps.userId, userId)))
      .returning({ id: zaps.id });

    logger.info(`Bulk delete: ${deleted.length} zaps deleted`, { userId });
    return successResponse(res, { deleted: deleted, count: deleted.length }, "Workflows deleted");
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/workflows/export/:id
// ─────────────────────────────────────────────
router.post(
  "/export/:id",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { id } = req.params;

    const zap = await db.query.zaps.findFirst({
      where: and(eq(zaps.id, id), eq(zaps.userId, userId)),
      with: {
        trigger: true,
        actions: { orderBy: (a, { asc }) => [asc(a.sortingOrder)] },
      },
    });

    if (!zap) {
      return res.status(404).json({ error: "Workflow not found" });
    }

    const exportedWorkflow = {
      version: "1.0.0",
      exportedAt: new Date().toISOString(),
      zap: {
        name: zap.name,
        description: zap.description,
        trigger: zap.trigger,
        actions: zap.actions,
        workflowDag: zap.workflowDag,
      },
    };

    logger.info(`Workflow exported: ${id}`, { userId });
    return successResponse(res, { export: exportedWorkflow });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/workflows/import
// ─────────────────────────────────────────────
router.post(
  "/import",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { zap, name } = req.body;

    if (!zap || !zap.trigger || !zap.actions) {
      return res.status(400).json({ error: "Invalid workflow format" });
    }

    const zapId = uuidv4();
    const triggerId = uuidv4();

    await db.transaction(async (tx) => {
      // Create zap
      await tx.insert(zaps).values({
        id: zapId,
        name: name || `${zap.name || "Imported"} Workflow`,
        description: zap.description || "",
        status: "paused",
        userId,
        workflowDag: zap.workflowDag || null,
      });

      // Create trigger
      await tx.insert(triggers).values({
        id: triggerId,
        zapId,
        type: zap.trigger.type,
        metadata: zap.trigger.metadata || {},
      });

      await tx.update(zaps).set({ triggerId }).where(eq(zaps.id, zapId));

      // Create actions
      for (let i = 0; i < zap.actions.length; i++) {
        await tx.insert(actions).values({
          id: uuidv4(),
          zapId,
          type: zap.actions[i].type,
          metadata: zap.actions[i].metadata || {},
          sortingOrder: i,
        });
      }
    });

    const created = await db.query.zaps.findFirst({
      where: eq(zaps.id, zapId),
      with: { trigger: true, actions: true },
    });

    logger.info(`Workflow imported: ${zapId}`, { userId });
    return successResponse(res, { workflow: created }, "Workflow imported successfully");
  })
);

export default router;
