import { Request, Response } from "express";
import { db } from "../core/config/db";
import { auditLogs } from "../db/schema";
import { eq, desc } from "drizzle-orm";
import { logger } from "../core/utils/logger";

export const listAuditLogs = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const logs = await db.query.auditLogs.findMany({
      where: eq(auditLogs.userId, userId),
      orderBy: [desc(auditLogs.timestamp)],
      limit: 100, // Return latest 100 logs
    });

    res.json(logs);
  } catch (error: any) {
    logger.error("List Audit Logs error:", { error: error.message });
    res.status(500).json({ error: "Failed to list audit logs" });
  }
};

export const getZapAuditLogs = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const zapId = req.params.zapId as string;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const logs = await db.query.auditLogs.findMany({
      where: and(eq(auditLogs.userId, userId), eq(auditLogs.zapId, zapId)),
      orderBy: [desc(auditLogs.timestamp)],
    });

    res.json(logs);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to list audit logs for zap" });
  }
};

import { and } from "drizzle-orm";
