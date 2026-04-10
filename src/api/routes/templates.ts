import { Router, Request, Response } from "express";
import { db } from "../../core/config/db";
import { zaps, triggers, actions } from "../../db/schema";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler } from "../middlewares/errorHandler";
import { eq, and } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

const router = Router();

// ─────────────────────────────────────────────
// GET /api/v1/templates — All public templates (no auth required)
// ─────────────────────────────────────────────
router.get(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const templates = await db.query.zaps.findMany({
      where: eq(zaps.isTemplate, true),
      with: {
        trigger: true,
        actions: {
          orderBy: (a, { asc }) => [asc(a.sortingOrder)],
        },
      },
    });

    // Enrich with human-readable metadata
    const enriched = templates.map((t) => ({
      ...t,
      actionCount: t.actions.length,
      triggerType: t.trigger?.type || "webhook",
    }));

    res.json({ templates: enriched, total: enriched.length });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/templates/:id — Single template detail
// ─────────────────────────────────────────────
router.get(
  "/:id",
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    const template = await db.query.zaps.findFirst({
      where: and(eq(zaps.id, id as string), eq(zaps.isTemplate, true)),
      with: {
        trigger: true,
        actions: {
          orderBy: (a, { asc }) => [asc(a.sortingOrder)],
        },
      },
    });

    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }

    res.json({ template });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/templates/:id/use — Clone a template into user's workspace
// ─────────────────────────────────────────────
router.post(
  "/:id/use",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { id } = req.params;
    const { name } = req.body;

    const template = await db.query.zaps.findFirst({
      where: and(eq(zaps.id, id as string), eq(zaps.isTemplate, true)),
      with: { trigger: true, actions: true },
    });

    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }

    const newZapId = uuidv4();
    let newTriggerId: string | undefined;

    await db.transaction(async (tx) => {
      await tx.insert(zaps).values({
        id: newZapId,
        name: name || `${template.name} (Copy)`,
        description: template.description || "",
        userId,
        status: "paused",
        isTemplate: false,
      });

      if (template.trigger) {
        newTriggerId = uuidv4();
        await tx.insert(triggers).values({
          id: newTriggerId,
          zapId: newZapId,
          type: template.trigger.type,
          metadata: template.trigger.metadata || {},
        });
        await tx.update(zaps).set({ triggerId: newTriggerId }).where(eq(zaps.id, newZapId));
      }

      for (let i = 0; i < template.actions.length; i++) {
        await tx.insert(actions).values({
          id: uuidv4(),
          zapId: newZapId,
          type: template.actions[i].type,
          metadata: template.actions[i].metadata || {},
          sortingOrder: i,
        });
      }
    });

    const created = await db.query.zaps.findFirst({
      where: eq(zaps.id, newZapId),
      with: { trigger: true, actions: true },
    });

    res.status(201).json({
      message: "Template cloned to your workspace",
      workflow: created,
    });
  })
);

export default router;
