import { db } from "../config/db";
import { auditLogs } from "../../db/schema";
import { v4 as uuidv4 } from "uuid";
import { logger } from "./logger";

export type AuditAction = "create" | "update" | "delete" | "execute";
export type AuditEntity = "zap" | "trigger" | "action";

export async function logAudit(params: {
  userId: string;
  zapId?: string;
  action: AuditAction;
  entity: AuditEntity;
  metadata?: Record<string, any>;
}) {
  try {
    await db.insert(auditLogs).values({
      id: uuidv4(),
      userId: params.userId,
      zapId: params.zapId || null,
      action: params.action,
      entity: params.entity,
      metadata: params.metadata || {},
      timestamp: new Date(),
    });
  } catch (error: any) {
    logger.error("Failed to write audit log:", { error: error.message });
  }
}
