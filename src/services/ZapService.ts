import { db } from "../core/config/db";
import { zaps, triggers, actions, zapRuns } from "../db/schema";
import { eq, and, desc, inArray } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { CreateZapDTO, UpdateZapDTO } from "../validators/zap.validator";
import { NotFoundError, BadRequestError } from "../core/utils/AppError";
import { logger } from "../core/utils/logger";

export class ZapService {
  /**
   * Get all zaps for a user with optional status filter
   */
  static async getUserZaps(userId: string, status?: string) {
    return await db.query.zaps.findMany({
      where: status
        ? and(eq(zaps.userId, userId), eq(zaps.status, status))
        : eq(zaps.userId, userId),
      with: {
        trigger: true,
        actions: { orderBy: (a, { asc }) => [asc(a.sortingOrder)] },
      },
      orderBy: [desc(zaps.updatedAt)],
    });
  }

  /**
   * Get a single zap by ID and UserID
   */
  static async getZapById(id: string, userId: string) {
    const zap = await db.query.zaps.findFirst({
      where: and(eq(zaps.id, id), eq(zaps.userId, userId)),
      with: {
        trigger: true,
        actions: { orderBy: (a, { asc }) => [asc(a.sortingOrder)] },
        runs: { orderBy: (r, { desc }) => [desc(r.startedAt)], limit: 10 },
      },
    });

    if (!zap) throw new NotFoundError("Zap not found");
    return zap;
  }

  /**
   * Create a new Zap with Trigger and Actions in a transaction
   */
  static async createZap(userId: string, data: CreateZapDTO) {
    const { name, description, trigger, actions: initialActions } = data;
    const zapId = uuidv4();

    return await db.transaction(async (tx) => {
      await tx.insert(zaps).values({
        id: zapId,
        name: name || "Untitled Zap",
        description: description || "",
        status: "paused",
        userId,
      });

      if (trigger) {
        const triggerId = uuidv4();
        await tx.insert(triggers).values({
          id: triggerId,
          zapId,
          type: trigger.type,
          metadata: trigger.metadata || {},
        });
        await tx.update(zaps).set({ triggerId }).where(eq(zaps.id, zapId));
      }

      if (initialActions?.length) {
        for (let i = 0; i < initialActions.length; i++) {
          await tx.insert(actions).values({
            id: uuidv4(),
            zapId,
            type: initialActions[i].type,
            metadata: initialActions[i].metadata || {},
            sortingOrder: i,
          });
        }
      }

      const created = await tx.query.zaps.findFirst({
        where: eq(zaps.id, zapId),
        with: { trigger: true, actions: true },
      });
      
      logger.info(`Enterprise Service: Zap created [${zapId}] for user [${userId}]`);
      return created;
    });
  }

  /**
   * Update Zap details or status
   */
  static async updateZap(id: string, userId: string, data: UpdateZapDTO) {
    const [existing] = await db
      .select()
      .from(zaps)
      .where(and(eq(zaps.id, id), eq(zaps.userId, userId)))
      .limit(1);

    if (!existing) throw new NotFoundError("Zap not found");

    const [updated] = await db
      .update(zaps)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(zaps.id, id))
      .returning();

    logger.info(`Enterprise Service: Zap updated [${id}]`);
    return updated;
  }

  /**
   * Delete Zap and all associated triggers, actions, and runs
   */
  static async deleteZap(id: string, userId: string) {
    const [existing] = await db
      .select()
      .from(zaps)
      .where(and(eq(zaps.id, id), eq(zaps.userId, userId)))
      .limit(1);

    if (!existing) throw new NotFoundError("Zap not found");

    await db.transaction(async (tx) => {
      await tx.delete(zapRuns).where(eq(zapRuns.zapId, id));
      await tx.delete(actions).where(eq(actions.zapId, id));
      await tx.delete(triggers).where(eq(triggers.zapId, id));
      await tx.delete(zaps).where(eq(zaps.id, id));
    });

    logger.info(`Enterprise Service: Zap deleted [${id}]`);
    return true;
  }
}
