import { Request, Response, NextFunction } from "express";
import { createClerkClient } from "@clerk/clerk-sdk-node";
import { config } from "../../core/config/environment";
import { logger } from "../../core/utils/logger";
import { db } from "../../core/config/db";
import { apiKeys } from "../../db/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const clerkClient = createClerkClient({
  secretKey: config.CLERK_SECRET_KEY,
  publishableKey: config.CLERK_PUBLISHABLE_KEY,
});

/**
 * API Key Authentication Middleware
 * Validates X-API-Key header against SHA-256 hashed keys in DB
 */
async function apiKeyAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const apiKeyHeader = req.headers["x-api-key"] as string;
    
    if (!apiKeyHeader) {
      res.status(401).json({ error: "Unauthorized: Missing API key" });
      return;
    }

    // Hash the provided key
    const keyHash = crypto.createHash("sha256").update(apiKeyHeader).digest("hex");

    // Find matching key in DB
    const [apiKey] = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.keyHash, keyHash))
      .limit(1);

    if (!apiKey) {
      res.status(401).json({ error: "Unauthorized: Invalid API key" });
      return;
    }

    // Update last used timestamp
    await db
      .update(apiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiKeys.id, apiKey.id));

    (req as any).userId = apiKey.userId;
    (req as any).authMethod = "api_key";
    
    next();
  } catch (error) {
    logger.error("API Key Auth Error:", { error });
    res.status(401).json({ error: "Unauthorized: Authentication failed" });
  }
}

/**
 * Combined Auth Middleware - tries API Key first, then Clerk JWT
 */
export const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const apiKeyHeader = req.headers["x-api-key"];

    // Try API Key authentication first
    if (apiKeyHeader) {
      return apiKeyAuth(req, res, next);
    }

    // Try Clerk JWT authentication
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const token = authHeader.split(" ")[1];
        const sessionClaims = await clerkClient.verifyToken(token);

        if (!sessionClaims) {
          res.status(401).json({ error: "Unauthorized: Invalid token" });
          return;
        }

        (req as any).auth = { userId: sessionClaims.sub };
        (req as any).userId = sessionClaims.sub;
        (req as any).authMethod = "clerk_jwt";

        return next();
      } catch (error) {
        logger.error("Clerk Token Verification Failed:", { error });
        res.status(401).json({ error: "Unauthorized: Authentication failed" });
        return;
      }
    }

    // No auth method provided
    res.status(401).json({ error: "Unauthorized: Missing authentication" });
  } catch (error) {
    logger.error("Auth Middleware Error:", { error });
    res.status(401).json({ error: "Unauthorized: Authentication failed" });
  }
};

export const optionalAuthMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const apiKeyHeader = req.headers["x-api-key"];

    if (apiKeyHeader) {
      // Silently try API key auth
      try {
        const keyHash = crypto.createHash("sha256").update(apiKeyHeader).digest("hex");
        const [apiKey] = await db
          .select()
          .from(apiKeys)
          .where(eq(apiKeys.keyHash, keyHash))
          .limit(1);

        if (apiKey) {
          await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, apiKey.id));
          (req as any).userId = apiKey.userId;
          (req as any).authMethod = "api_key";
        }
      } catch (error) {
        // Ignore errors for optional auth
      }
    } else if (authHeader?.startsWith("Bearer ")) {
      try {
        const token = authHeader.split(" ")[1];
        const sessionClaims = await clerkClient.verifyToken(token);
        if (sessionClaims) {
          (req as any).auth = { userId: sessionClaims.sub };
          (req as any).userId = sessionClaims.sub;
          (req as any).authMethod = "clerk_jwt";
        }
      } catch (error) {
        // Ignore errors for optional auth
      }
    }
    
    next();
  } catch (error) {
    next();
  }
};

export const generateToken = (userId: string, email: string) => {
  throw new Error("generateToken is deprecated: use Clerk on the frontend");
};
