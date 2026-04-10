import Redis from "ioredis";
import { config } from "./environment";
import { logger } from "../utils/logger";

const redisConfig = {
  host: config.REDIS_HOST,
  port: config.REDIS_PORT,
  password: config.REDIS_PASSWORD,
  maxRetriesPerRequest: null, // Critical for BullMQ
  tls: config.REDIS_USE_TLS ? {} : undefined,
};

export const redisConnection = new Redis(redisConfig);

redisConnection.on("connect", () => {
  logger.info(`🔍 Redis connected to ${config.REDIS_HOST}:${config.REDIS_PORT}`);
});

redisConnection.on("error", (error) => {
  logger.error("Redis connection error:", { error: error.message });
});
