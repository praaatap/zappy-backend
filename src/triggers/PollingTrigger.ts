import { eq } from "drizzle-orm";
import axios, { AxiosRequestConfig, AxiosResponse } from "axios";

import { db } from "../core/config/db";
import { triggers, zaps, integrations, webhookLogs, deadLetterQueue } from "../db/schema";
import { logger } from "../core/utils/logger";
import { agent } from "../engine/ExecutionAgent";

export interface PollingTriggerConfig {
  triggerId: string;
  zapId: string;
  pollUrl: string;
  pollInterval: number; // seconds
  method?: "GET" | "POST" | "PUT" | "PATCH";
  headers?: Record<string, string>;
  body?: Record<string, any>;
  integrationId?: string; // optional: pull auth from integration
  conditionPath?: string; // JSON path to evaluate for new items
  lastPolledCursor?: string; // pagination or timestamp cursor
}

export interface PollResult {
  hasNewData: boolean;
  items: Record<string, any>[];
  nextCursor?: string;
}

export class PollingTrigger {
  static id = "polling";

  private config: PollingTriggerConfig;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private isRunning = false;

  constructor(config: PollingTriggerConfig) {
    this.config = config;
  }

  // ─────────────────────────────────────────────
  // Register and start polling
  // ─────────────────────────────────────────────

  async register(): Promise<{ success: true; triggerId: string; pollInterval: number }> {
    logger.info(`Registering polling trigger for Zap ${this.config.zapId}`, {
      triggerId: this.config.triggerId,
      pollInterval: this.config.pollInterval,
    });

    // Persist initial registration to DB
    await db
      .update(triggers)
      .set({
        isActive: true,
        metadata: this.config,
        pollInterval: this.config.pollInterval,
      })
      .where(eq(triggers.id, this.config.triggerId));

    this.start();
    return { success: true, triggerId: this.config.triggerId, pollInterval: this.config.pollInterval };
  }

  start(): void {
    if (this.isRunning) {
      logger.warn(`Polling trigger ${this.config.triggerId} is already running`);
      return;
    }
    this.isRunning = true;
    this.scheduleNextPoll();
  }

  stop(): void {
    this.isRunning = false;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    logger.info(`Stopped polling trigger ${this.config.triggerId}`);
  }

  // ─────────────────────────────────────────────
  // Core polling loop
  // ─────────────────────────────────────────────

  private scheduleNextPoll(): void {
    if (!this.isRunning) return;

    const delayMs = this.config.pollInterval * 1000;
    this.pollTimer = setTimeout(async () => {
      try {
        await this.poll();
      } catch (error) {
        logger.error(`Polling error for trigger ${this.config.triggerId}:`, {
          error: error instanceof Error ? error.message : String(error),
        });
      } finally {
        // Update lastPolledAt timestamp
        await db
          .update(triggers)
          .set({ lastPolledAt: new Date() })
          .where(eq(triggers.id, this.config.triggerId));

        // Schedule next poll regardless of success/failure
        this.scheduleNextPoll();
      }
    }, delayMs);
  }

  private async poll(): Promise<void> {
    logger.debug(`Polling ${this.config.pollUrl} for Zap ${this.config.zapId}`);

    const requestConfig = await this.buildRequestConfig();

    let response: AxiosResponse;
    try {
      response = await axios(requestConfig);
    } catch (error: any) {
      logger.error(`HTTP request failed for trigger ${this.config.triggerId}:`, {
        status: error.response?.status,
        message: error.message,
      });
      return;
    }

    const result = this.parseResponse(response);

    if (!result.hasNewData || result.items.length === 0) {
      logger.debug(`No new data from polling Zap ${this.config.zapId}`);
      return;
    }

    logger.info(`Found ${result.items.length} new item(s) for Zap ${this.config.zapId}`);

    // Enqueue each new item as a zap run
    for (const item of result.items) {
      await agent.enqueue({
        zapId: this.config.zapId,
        payload: item,
        source: "polling",
      });
    }

    // Persist cursor for next poll
    if (result.nextCursor) {
      this.config.lastPolledCursor = result.nextCursor;
    }
  }

  // ─────────────────────────────────────────────
  // Request building with integration auth
  // ─────────────────────────────────────────────

  private async buildRequestConfig(): Promise<AxiosRequestConfig> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "Zappy-PollingTrigger/1.0",
      ...this.config.headers,
    };

    // If an integration is specified, merge its auth tokens
    if (this.config.integrationId) {
      const integration = await db.query.integrations.findFirst({
        where: eq(integrations.id, this.config.integrationId),
      });

      if (integration?.accessToken) {
        // Standard Bearer token injection
        headers["Authorization"] = `Bearer ${integration.accessToken}`;

        // Service-specific header overrides
        if (integration.service === "github") {
          headers["Accept"] = "application/vnd.github.v3+json";
        } else if (integration.service === "slack") {
          headers["Authorization"] = `Bearer ${integration.accessToken}`;
        }
      }
    }

    const config: AxiosRequestConfig = {
      url: this.config.pollUrl,
      method: this.config.method || "GET",
      headers,
      params: this.config.lastPolledCursor
        ? { cursor: this.config.lastPolledCursor }
        : undefined,
    };

    if (this.config.body && this.config.method !== "GET") {
      config.data = this.config.body;
    }

    return config;
  }

  // ─────────────────────────────────────────────
  // Response parsing
  // ─────────────────────────────────────────────

  private parseResponse(response: AxiosResponse): PollResult {
    const data = response.data;

    // If data is already an array, treat each element as an item
    if (Array.isArray(data)) {
      return { hasNewData: data.length > 0, items: data };
    }

    // If data is an object, look for common array keys
    if (typeof data === "object" && data !== null) {
      const arrayKeys = ["items", "results", "data", "records", "entries", "events"];
      for (const key of arrayKeys) {
        if (Array.isArray(data[key])) {
          return {
            hasNewData: data[key].length > 0,
            items: data[key],
            nextCursor: data.next_cursor ?? data.next_page ?? data.pagination?.next,
          };
        }
      }

      // If the object has no recognizable array, wrap it as a single item
      return { hasNewData: true, items: [data] };
    }

    return { hasNewData: false, items: [] };
  }

  // ─────────────────────────────────────────────
  // Static factory — loads all polling triggers from DB
  // ─────────────────────────────────────────────

  static async bootstrapAll(): Promise<PollingTrigger[]> {
    const activeTriggers = await db.query.triggers.findMany({
      where: eq(triggers.isActive, true),
    });

    const pollingTriggers: PollingTrigger[] = [];

    for (const trigger of activeTriggers) {
      if (trigger.type !== "polling") continue;
      if (!trigger.zapId) continue;

      const metadata = trigger.metadata as PollingTriggerConfig | null;
      if (!metadata?.pollUrl) continue;

      const pollInterval = trigger.pollInterval ?? metadata.pollInterval ?? 300; // default 5 min

      const instance = new PollingTrigger({
        triggerId: trigger.id,
        zapId: trigger.zapId,
        pollUrl: metadata.pollUrl,
        pollInterval,
        method: metadata.method,
        headers: metadata.headers,
        body: metadata.body,
        integrationId: metadata.integrationId,
        conditionPath: metadata.conditionPath,
        lastPolledCursor: metadata.lastPolledCursor,
      });

      instance.start();
      pollingTriggers.push(instance);
    }

    logger.info(`Bootstrapped ${pollingTriggers.length} polling trigger(s)`);
    return pollingTriggers;
  }
}
