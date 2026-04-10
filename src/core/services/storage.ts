import { redisConnection } from "../config/redis";
import { logger } from "../utils/logger";

/**
 * Zappy Persistence Service (Key-Value Storage)
 * Allows workflows to store and retrieve data between runs.
 */
export class StorageService {
  private static PREFIX = "zappy:storage:";

  /**
   * Set a value in storage.
   * Format: zappy:storage:{userId}:{key}
   */
  async set(userId: string, key: string, value: any, ttlSeconds?: number): Promise<void> {
    const fullKey = `${StorageService.PREFIX}${userId}:${key}`;
    const serialized = JSON.stringify(value);
    
    if (ttlSeconds) {
      await redisConnection.setex(fullKey, ttlSeconds, serialized);
    } else {
      await redisConnection.set(fullKey, serialized);
    }
    
    logger.debug(`[Storage] Set key: ${key} for user: ${userId}`);
  }

  /**
   * Get a value from storage.
   */
  async get(userId: string, key: string): Promise<any> {
    const fullKey = `${StorageService.PREFIX}${userId}:${key}`;
    const value = await redisConnection.get(fullKey);
    
    if (!value) return null;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  /**
   * Delete a key.
   */
  async del(userId: string, key: string): Promise<void> {
    const fullKey = `${StorageService.PREFIX}${userId}:${key}`;
    await redisConnection.del(fullKey);
  }

  /**
   * List keys by pattern (Senior utility)
   */
  async listKeys(userId: string, pattern: string = "*"): Promise<string[]> {
    const searchPattern = `${StorageService.PREFIX}${userId}:${pattern}`;
    const keys = await redisConnection.keys(searchPattern);
    return keys.map(k => k.replace(`${StorageService.PREFIX}${userId}:`, ""));
  }
}

// Global instance for convenience
export const storageService = new StorageService();
