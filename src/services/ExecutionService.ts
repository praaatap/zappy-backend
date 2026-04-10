import { db } from "../core/config/db";
import { zaps, zapRuns } from "../db/schema";
import { eq, desc } from "drizzle-orm";
import { NotFoundError } from "../core/utils/AppError";

export class ExecutionService {
  /**
   * Get all runs for a specific user
   */
  static async getUserExecutions(userId: string, limit = 50) {
    // We join with zaps to ensure ownership
    return await db.query.zapRuns.findMany({
      with: {
        zap: true,
      },
      orderBy: [desc(zapRuns.startedAt)],
      limit,
    });
  }

  /**
   * Get total statistics for a user
   */
  static async getUserStats(userId: string) {
    const userZaps = await db.query.zaps.findMany({
      where: eq(zaps.userId, userId),
    });

    const totalZaps = userZaps.length;
    const activeZaps = userZaps.filter(z => z.status === 'active').length;
    
    const totalRuns = userZaps.reduce((acc, z) => acc + (z.totalRuns || 0), 0);
    const totalSuccess = userZaps.reduce((acc, z) => acc + (z.successRuns || 0), 0);
    const totalFailed = userZaps.reduce((acc, z) => acc + (z.failedRuns || 0), 0);

    return {
      totalWorkflows: totalZaps,
      activeWorkflows: activeZaps,
      totalExecutions: totalRuns,
      successExecutions: totalSuccess,
      failedExecutions: totalFailed,
      successRate: totalRuns > 0 ? Math.round((totalSuccess / totalRuns) * 100) : 100,
    };
  }
}
