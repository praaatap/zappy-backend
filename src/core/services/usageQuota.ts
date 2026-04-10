import { db } from "../core/config/db";
import { users, subscriptions } from "../db/schema";
import { eq } from "drizzle-orm";
import { logger } from "../core/utils/logger";
import { BadRequestError } from "../core/utils/AppError";

/**
 * Plan quotas and limits
 */
export const PLAN_LIMITS = {
  free: {
    monthlyRuns: 1000,
    maxZaps: 10,
    maxActionsPerZap: 10,
    pollingIntervalMin: 300, // 5 minutes
    retentionDays: 7,
  },
  pro: {
    monthlyRuns: 50000,
    maxZaps: 100,
    maxActionsPerZap: 50,
    pollingIntervalMin: 60, // 1 minute
    retentionDays: 30,
  },
  enterprise: {
    monthlyRuns: 1000000,
    maxZaps: -1, // Unlimited
    maxActionsPerZap: -1, // Unlimited
    pollingIntervalMin: 15, // 15 seconds
    retentionDays: 365,
  },
};

/**
 * Usage Quota Service
 * Enforces plan-based limits
 */
export class UsageQuotaService {
  /**
   * Check if user can execute a zap (within monthly quota)
   */
  static async canExecuteZap(userId: string): Promise<{
    allowed: boolean;
    remaining: number;
    limit: number;
  }> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new BadRequestError("User not found");
    }

    const plan = user.plan || "free";
    const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS];
    const quota = user.usageQuota as { monthlyRuns: number; usedRuns: number };

    const remaining = quota.monthlyRuns - quota.usedRuns;

    if (remaining <= 0) {
      logger.warn(`[UsageQuota] User ${userId} exceeded monthly quota`, {
        plan,
        used: quota.usedRuns,
        limit: quota.monthlyRuns,
      });

      return {
        allowed: false,
        remaining: 0,
        limit: quota.monthlyRuns,
      };
    }

    return {
      allowed: true,
      remaining,
      limit: quota.monthlyRuns,
    };
  }

  /**
   * Increment usage counter after successful execution
   */
  static async incrementUsage(userId: string): Promise<void> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) return;

    const quota = user.usageQuota as { monthlyRuns: number; usedRuns: number };
    quota.usedRuns += 1;

    await db
      .update(users)
      .set({ usageQuota: quota, updatedAt: new Date() })
      .where(eq(users.id, userId));
  }

  /**
   * Reset monthly quota (called by Stripe webhook or manually)
   */
  static async resetMonthlyUsage(userId: string): Promise<void> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) return;

    const plan = user.plan || "free";
    const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS];

    await db
      .update(users)
      .set({
        usageQuota: {
          monthlyRuns: limits.monthlyRuns,
          usedRuns: 0,
        },
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    logger.info(`[UsageQuota] Reset monthly usage for user ${userId}`);
  }

  /**
   * Check if user can create a zap
   */
  static async canCreateZap(userId: string): Promise<{ allowed: boolean; limit: number }> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new BadRequestError("User not found");
    }

    const plan = user.plan || "free";
    const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS];

    // Count existing zaps
    const zaps = await db.query.zaps.findMany({
      where: eq(zaps.userId, userId),
    });

    const allowed = limits.maxZaps === -1 || zaps.length < limits.maxZaps;

    return {
      allowed,
      limit: limits.maxZaps,
    };
  }

  /**
   * Get user's current usage
   */
  static async getUsage(userId: string): Promise<{
    plan: string;
    monthlyRuns: number;
    usedRuns: number;
    remainingRuns: number;
    usagePercentage: number;
    zapCount: number;
    zapLimit: number;
  }> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new BadRequestError("User not found");
    }

    const plan = user.plan || "free";
    const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS];
    const quota = user.usageQuota as { monthlyRuns: number; usedRuns: number };

    const zaps = await db.query.zaps.findMany({
      where: eq(zaps.userId, userId),
    });

    return {
      plan,
      monthlyRuns: quota.monthlyRuns,
      usedRuns: quota.usedRuns,
      remainingRuns: Math.max(0, quota.monthlyRuns - quota.usedRuns),
      usagePercentage: (quota.usedRuns / quota.monthlyRuns) * 100,
      zapCount: zaps.length,
      zapLimit: limits.maxZaps,
    };
  }

  /**
   * Upgrade user plan
   */
  static async upgradePlan(userId: string, newPlan: "free" | "pro" | "enterprise"): Promise<void> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new BadRequestError("User not found");
    }

    const limits = PLAN_LIMITS[newPlan];

    await db
      .update(users)
      .set({
        plan: newPlan,
        usageQuota: {
          monthlyRuns: limits.monthlyRuns,
          usedRuns: 0,
        },
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    logger.info(`[UsageQuota] Upgraded user ${userId} to ${newPlan}`);
  }
}
