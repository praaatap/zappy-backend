import { Router, Request, Response } from "express";
import { db } from "../../core/config/db";
import { users } from "../../db/schema";
import { authMiddleware } from "../middlewares/auth";
import { asyncHandler, logger } from "../middlewares/errorHandler";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const router = Router();

// ─────────────────────────────────────────────
// GET /api/v1/auth/me — Get current user profile
// ─────────────────────────────────────────────
router.get(
  "/me",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return res.status(404).json({ error: "User profile not found. Please sync first." });
    }

    res.json({ user });
  })
);

// ─────────────────────────────────────────────
// PUT /api/v1/auth/profile — Update display name / avatar
// ─────────────────────────────────────────────
router.put(
  "/profile",
  authMiddleware,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const { name, imageUrl } = req.body;

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: "User not found" });
    }

    const [updated] = await db
      .update(users)
      .set({
        ...(name ? { name } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    res.json({ user: updated });
  })
);

// ─────────────────────────────────────────────
// POST /api/v1/auth/webhook — Clerk webhook: sync user to our DB
// Called by Clerk when a user is created, updated, or deleted.
// ─────────────────────────────────────────────
router.post(
  "/webhook",
  asyncHandler(async (req: Request, res: Response) => {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
    const svixId = req.headers["svix-id"] as string;
    const svixTimestamp = req.headers["svix-timestamp"] as string;
    const svixSignature = req.headers["svix-signature"] as string;

    // ── Signature Verification ──────────────────
    if (webhookSecret && svixId && svixTimestamp && svixSignature) {
      const signedContent = `${svixId}.${svixTimestamp}.${JSON.stringify(req.body)}`;
      const expectedSig = crypto
        .createHmac("sha256", webhookSecret)
        .update(signedContent)
        .digest("base64");

      const receivedSig = svixSignature.split(" ")[0].replace("v1,", "");
      if (expectedSig !== receivedSig) {
        logger.warn("Clerk webhook signature mismatch");
        return res.status(401).json({ error: "Invalid webhook signature" });
      }
    }

    const { type, data } = req.body;
    logger.info(`Clerk webhook received: ${type}`, { userId: data?.id });

    if (type === "user.created" || type === "user.updated") {
      const { id, email_addresses, first_name, last_name, image_url } = data;

      const primaryEmail = email_addresses?.find(
        (e: any) => e.id === data.primary_email_address_id
      )?.email_address;

      if (!primaryEmail) {
        return res.status(400).json({ error: "No primary email found" });
      }

      const fullName = [first_name, last_name].filter(Boolean).join(" ") || null;

      // Upsert user
      await db
        .insert(users)
        .values({
          id,
          name: fullName,
          email: primaryEmail,
          imageUrl: image_url || null,
        })
        .onConflictDoUpdate({
          target: users.id,
          set: {
            name: fullName,
            email: primaryEmail,
            imageUrl: image_url || null,
            updatedAt: new Date(),
          },
        });

      logger.info(`User ${type === "user.created" ? "created" : "updated"}: ${id}`);
    }

    if (type === "user.deleted") {
      const { id } = data;
      // Cascade deletes happen via FK constraints
      await db.delete(users).where(eq(users.id, id));
      logger.info(`User deleted: ${id}`);
    }

    return res.status(200).json({ received: true });
  })
);

export default router;
