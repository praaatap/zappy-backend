import { Request, Response } from "express";
import { db } from "../core/config/db";
import { apiKeys } from "../db/schema";
import { eq, desc, and } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";
import { logger } from "../core/utils/logger";

export const createApiKey = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId; 
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ error: "Name is required" });
    }

    const rawKey = `zp_${uuidv4().replace(/-/g, "")}`;
    const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");

    const newKey = {
      id: uuidv4(),
      userId,
      name,
      keyHash,
      createdAt: new Date(),
    };

    await db.insert(apiKeys).values(newKey);

    logger.info(`🔑 API Key created: ${name} for user ${userId}`);

    // Return the raw key ONLY once
    res.status(201).json({
      ...newKey,
      key: rawKey,
      message: "Please store this key safely. It will not be shown again."
    });
  } catch (error: any) {
    logger.error("Create API Key error:", { error: error.message });
    res.status(500).json({ error: "Failed to create API key" });
  }
};

export const listApiKeys = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const keys = await db.query.apiKeys.findMany({
      where: eq(apiKeys.userId, userId),
      orderBy: [desc(apiKeys.createdAt)],
    });

    // Don't return the hash
    const safeKeys = keys.map(({ keyHash, ...rest }) => rest);
    res.json(safeKeys);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to list API keys" });
  }
};

export const deleteApiKey = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const id = req.params.id as string;

    if (!userId) return res.status(401).json({ error: "Unauthorized" });

    const deleted = await db.delete(apiKeys)
      .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId)))
      .returning();

    if (deleted.length === 0) {
      return res.status(404).json({ error: "API Key not found" });
    }

    logger.info(`🔑 API Key revoked: ${id}`);
    res.json({ message: "API key revoked successfully" });
  } catch (error: any) {
    res.status(500).json({ error: "Failed to revoke API key" });
  }
};
