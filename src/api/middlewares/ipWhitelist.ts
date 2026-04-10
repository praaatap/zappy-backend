import { Request, Response, NextFunction } from "express";
import { db } from "../../core/config/db";
import { zaps, webhookLogs } from "../../db/schema";
import { eq } from "drizzle-orm";
import { logger } from "../../core/utils/logger";
import { v4 as uuidv4 } from "uuid";

/**
 * Extract client IP from request, handling proxy headers.
 */
function getClientIp(req: Request): string {
  // Check standard proxy headers in order of trust
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) {
    // x-forwarded-for can be comma-separated list; take the first (original client)
    const ips = typeof forwarded === "string" ? forwarded.split(",") : [];
    return ips[0]?.trim() || req.socket.remoteAddress || "unknown";
  }

  const realIp = req.headers["x-real-ip"];
  if (realIp) {
    return typeof realIp === "string" ? realIp : realIp[0];
  }

  return req.socket.remoteAddress || "unknown";
}

/**
 * Check if an IP address is in the whitelist.
 * Supports exact IPs and CIDR notation (e.g., "192.168.1.0/24").
 */
function isIpWhitelisted(ip: string, whitelist: string[]): boolean {
  if (!whitelist || whitelist.length === 0) {
    // No whitelist configured — allow all
    return true;
  }

  for (const entry of whitelist) {
    if (entry.includes("/")) {
      // CIDR notation check
      if (ipInCidr(ip, entry)) {
        return true;
      }
    } else {
      // Exact match
      if (ip === entry) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Check if an IP falls within a CIDR range.
 * Simplified implementation supporting IPv4 CIDR only.
 */
function ipInCidr(ip: string, cidr: string): boolean {
  const [cidrIp, maskBitsStr] = cidr.split("/");
  const maskBits = parseInt(maskBitsStr, 10);

  if (isNaN(maskBits) || maskBits < 0 || maskBits > 32) {
    return false;
  }

  // Convert IPs to 32-bit integers
  const ipInt = ipToInt(ip);
  const cidrInt = ipToInt(cidrIp);

  if (ipInt === null || cidrInt === null) {
    return false;
  }

  // Create mask and compare
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (cidrInt & mask);
}

/**
 * Convert an IPv4 address string to a 32-bit unsigned integer.
 */
function ipToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    return null;
  }

  let result = 0;
  for (let i = 0; i < 4; i++) {
    const octet = parseInt(parts[i], 10);
    if (isNaN(octet) || octet < 0 || octet > 255) {
      return null;
    }
    result = (result << 8) | octet;
  }

  return result >>> 0; // Ensure unsigned
}

/**
 * IP Whitelist Middleware for Webhook Endpoints.
 *
 * Validates the incoming request's IP address against the zap's configured ipWhitelist.
 * If the zap has no whitelist configured, all IPs are allowed.
 * Logs all webhook delivery attempts to webhook_logs table regardless of IP check result.
 *
 * Usage: Apply to routes that receive external webhook deliveries.
 * Must be used AFTER the zapId is extracted from the route params.
 */
export const ipWhitelistMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const zapId = req.params["zapId"] as string | undefined;

    if (!zapId) {
      // No zapId in route — let downstream handler deal with it
      next();
      return;
    }

    const clientIp = getClientIp(req);

    // Fetch zap with its IP whitelist
    const zap = await db.query.zaps.findFirst({
      where: eq(zaps.id, zapId),
      columns: { id: true, ipWhitelist: true },
    });

    // Prepare log entry
    const logId = uuidv4();
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === "string") {
        headers[key] = value;
      } else if (Array.isArray(value)) {
        headers[key] = value.join(", ");
      }
    }

    // If zap not found, let downstream handle the 404
    if (!zap) {
      next();
      return;
    }

    const ipWhitelist = (zap.ipWhitelist as string[]) || [];

    // Check IP against whitelist
    if (!isIpWhitelisted(clientIp, ipWhitelist)) {
      logger.warn(`Webhook rejected: IP ${clientIp} not whitelisted for Zap ${zapId}`, {
        zapId,
        sourceIp: clientIp,
      });

      // Log the rejected attempt
      await db.insert(webhookLogs).values({
        id: logId,
        zapId,
        payload: req.body || {},
        headers,
        sourceIp: clientIp,
        delivered: false,
        errorMessage: `IP ${clientIp} not in whitelist`,
        verified: false,
        createdAt: new Date(),
      });

      res.status(403).json({
        error: "Forbidden: Your IP address is not allowed to trigger this webhook",
      });
      return;
    }

    // IP is allowed — attach metadata to request for downstream use
    (req as any).clientIp = clientIp;
    (req as any).webhookLogId = logId;

    // Log the accepted webhook attempt
    await db.insert(webhookLogs).values({
      id: logId,
      zapId,
      payload: req.body || {},
      headers,
      sourceIp: clientIp,
      delivered: false, // Will be updated by downstream handler on success
      verified: false,  // Will be updated by HMAC verification if present
      createdAt: new Date(),
    });

    next();
  } catch (error: any) {
    logger.error("IP Whitelist Middleware Error:", {
      error: error.message,
      zapId: req.params["zapId"],
    });
    // Fail open — let request through if middleware fails unexpectedly
    next();
  }
};

/**
 * Utility: Update a webhook log entry after delivery attempt.
 * Call this from the webhook handler after processing is complete.
 */
export async function updateWebhookLog(
  logId: string,
  options: {
    delivered?: boolean;
    errorMessage?: string;
    signature?: string;
    verified?: boolean;
  }
): Promise<void> {
  const updates: Record<string, any> = {};

  if (options.delivered !== undefined) {
    updates.delivered = options.delivered;
    if (options.delivered) {
      updates.deliveredAt = new Date();
    }
  }
  if (options.errorMessage !== undefined) {
    updates.errorMessage = options.errorMessage;
  }
  if (options.signature !== undefined) {
    updates.signature = options.signature;
  }
  if (options.verified !== undefined) {
    updates.verified = options.verified;
  }

  if (Object.keys(updates).length > 0) {
    await db
      .update(webhookLogs)
      .set(updates)
      .where(eq(webhookLogs.id, logId));
  }
}

export { getClientIp, isIpWhitelisted };
