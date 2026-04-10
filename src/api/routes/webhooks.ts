import { Router, Request, Response } from "express";
import { db } from "../../core/config/db";
import { zaps } from "../../db/schema";
import { eq } from "drizzle-orm";
import { asyncHandler, logger } from "../middlewares/errorHandler";
import { webhookRateLimiter } from "../middlewares/rateLimiter";
import { agent } from "../../engine/ExecutionAgent";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";

const router = Router();

// ─────────────────────────────────────────────
// POST /api/v1/webhooks/trigger/:zapId
// Public endpoint — secured by per-zap HMAC webhook secret
// ─────────────────────────────────────────────
router.post(
  "/trigger/:zapId",
  webhookRateLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const { zapId } = req.params;
    const payload = req.body;
    const traceId = uuidv4(); // Unique correlation ID for this entire request lifetime

    // 1. Fetch the zap
    const zap = await db.query.zaps.findFirst({
      where: eq(zaps.id, zapId as string),
    });

    if (!zap) {
      return res.status(404).json({ error: "Zap not found" });
    }

    if (zap.status !== "active") {
      return res.status(400).json({ error: "Zap is paused. Activate it to receive triggers." });
    }

    // 2. Verify HMAC signature (if the zap has a secret and caller sent signature)
    const zapSecret = zap.webhookSecret;
    const signature = req.headers["x-zappy-signature"] as string | undefined;

    if (zapSecret && signature) {
      const expectedSig = crypto
        .createHmac("sha256", zapSecret)
        .update(JSON.stringify(payload))
        .digest("hex");

      const trusted = crypto.timingSafeEqual(
        Buffer.from(`sha256=${expectedSig}`),
        Buffer.from(signature)
      );

      if (!trusted) {
        logger.warn(`Webhook signature mismatch for zap: ${zapId}`, { traceId });
        return res.status(401).json({ error: "Invalid webhook signature" });
      }
    }

    logger.info(`Webhook trigger received for Zap: ${zapId}`, { traceId });

    // 3. Enqueue for background execution (Senior approach: Async + Priority)
    const priority = (req.headers["x-zappy-priority"] as any) || "normal";
    const jobId = await agent.enqueue({
      zapId: zapId as string,
      payload,
      traceId,
      priority,
      source: "webhook",
    });

    return res.status(202).json({
      message: "Zap trigger accepted and queued",
      jobId,
      traceId,
      status: "queued",
    });
  })
);

// ─────────────────────────────────────────────
// GET /api/v1/webhooks/trigger/:zapId — Endpoint info (for GET-based trigger tests)
// ─────────────────────────────────────────────
router.get(
  "/trigger/:zapId",
  asyncHandler(async (req: Request, res: Response) => {
    const { zapId } = req.params;

    const zap = await db.query.zaps.findFirst({
      where: eq(zaps.id, zapId as string),
      columns: { id: true, name: true, status: true },
    });

    if (!zap) {
      return res.status(404).json({ error: "Zap not found" });
    }

    res.json({
      zapId: zap.id,
      name: zap.name,
      status: zap.status,
      endpoint: `POST /api/v1/webhooks/trigger/${zapId}`,
      securedBy: "x-zappy-signature (HMAC-SHA256, optional)",
    });
  })
);

export default router;
