import { db } from "../config/db";
import { zaps, actions, zapRuns } from "../../db/schema";
import { eq, asc } from "drizzle-orm";
import { logger } from "./logger";
import { emitZapUpdate } from "./socket";
import axios from "axios";

export interface ZapExecutionPayload {
  [key: string]: any;
}

/**
 * Core utility to execute a Zap's actions based on a trigger payload.
 * Enhanced with Enterprise Filter Logic.
 */
export async function executeZap(zapId: string, triggerPayload: any) {
  logger.info(`⚡ Starting execution for Zap: ${zapId}`);

  // 1. Fetch Zap and its actions
  const zap = await db.query.zaps.findFirst({
    where: eq(zaps.id, zapId),
    with: {
      actions: {
        orderBy: [asc(actions.sortingOrder)],
      },
    },
  });

  if (!zap || zap.status !== "active") {
    logger.warn(`Zap ${zapId} not found or inactive.`);
    return;
  }

  // 2. Create Execution Log Entry
  const runId = Math.random().toString(36).substring(7);
  const startTime = Date.now();
  
  await db.insert(zapRuns).values({
    id: runId,
    zapId: zap.id,
    triggerPayload: triggerPayload,
    status: "running",
    startedAt: new Date(),
  });

  // Broadcast: Execution Started
  emitZapUpdate(zapId, "execution_started", { runId, timestamp: new Date() });

  const results: any[] = [];
  let success = true;
  let status: "success" | "failed" | "filtered" = "success";

  // 3. Execute Actions sequentially
  for (const action of zap.actions) {
    try {
      logger.info(`   - Executing action: ${action.type} (${action.id})`);
      
      // Special Logic for 'Filter' Action
      if (action.type === "filter") {
        const passed = evaluateFilter(action.metadata, triggerPayload);
        if (!passed) {
          logger.info(`   - 🛑 Workflow filtered out at action: ${action.id}`);
          results.push({ actionId: action.id, status: "filtered", message: "Condition not met" });
          status = "filtered";
          break; // Stop execution
        }
        results.push({ actionId: action.id, status: "success", result: "Filter passed" });
        continue;
      }

      const result = await runAction(action.type, action.metadata, triggerPayload);
      results.push({ actionId: action.id, status: "success", result });
    } catch (error: any) {
      logger.error(`   - Action failed: ${action.type}`, { error: error.message });
      results.push({ actionId: action.id, status: "failed", error: error.message });
      success = false;
      status = "failed";
      break; // Stop execution on first failure
    }
  }

  // 4. Update Final Status
  const endTime = Date.now();
  await db.update(zapRuns)
    .set({
      status,
      triggerPayload: triggerPayload,
      actionResults: results,
      completedAt: new Date(),
      durationMs: endTime - startTime,
    })
    .where(eq(zapRuns.id, runId));

  // Broadcast: Execution Finished
  emitZapUpdate(zapId, "execution_finished", { 
    runId, 
    status, 
    durationMs: endTime - startTime,
    results 
  });

  logger.info(`✅ Zap ${zapId} finished with status: ${status.toUpperCase()}`);
  return { runId, success: status !== "failed", status };
}

/**
 * Filter Evaluation Logic (Enterprise Feature)
 */
function evaluateFilter(metadata: any, payload: any): boolean {
  const { field, operator, value } = metadata;
  const actualValue = payload[field];

  switch (operator) {
    case "equals":
      return String(actualValue) === String(value);
    case "contains":
      return String(actualValue).toLowerCase().includes(String(value).toLowerCase());
    case "greater_than":
      return Number(actualValue) > Number(value);
    case "less_than":
      return Number(actualValue) < Number(value);
    case "exists":
      return actualValue !== undefined && actualValue !== null;
    default:
      return true;
  }
}

/**
 * Dispatcher for different action types
 */
async function runAction(type: string, metadata: any, payload: any) {
  const interpolate = (str: string) => {
    if (typeof str !== 'string') return str;
    return str.replace(/\{\{(.*?)\}\}/g, (_, key) => payload[key.trim()] || "");
  };

  switch (type) {
    case "slack":
      return await sendSlackMessage(metadata.webhookUrl, interpolate(metadata.message || "Zap triggered!"));
    case "discord":
      return await sendDiscordMessage(metadata.webhookUrl, interpolate(metadata.message || "Zap triggered!"));
    case "email":
      return await sendEmail(metadata.to, interpolate(metadata.subject || "Zappy Alert"), interpolate(metadata.body || "Zap triggered!"));
    default:
      throw new Error(`Unsupported action type: ${type}`);
  }
}

/**
 * Integration: Slack
 */
async function sendSlackMessage(webhookUrl: string, text: string) {
  if (!webhookUrl) throw new Error("Slack Webhook URL missing");
  await axios.post(webhookUrl, { text });
  return { delivered: true };
}

/**
 * Integration: Discord
 */
async function sendDiscordMessage(webhookUrl: string, content: string) {
  if (!webhookUrl) throw new Error("Discord Webhook URL missing");
  await axios.post(webhookUrl, { content });
  return { delivered: true };
}

import nodemailer from "nodemailer";

/**
 * Integration: Email (Nodemailer)
 */
async function sendEmail(to: string, subject: string, body: string) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
     logger.warn("SMTP credentials are not fully configured. Skipping real email send.");
     return { simulated: true, to, subject };
  }
  
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  const info = await transporter.sendMail({
    from: `"Zappy Automation" <${SMTP_USER}>`,
    to,
    subject,
    text: body,
    html: `<p>${body}</p>`,
  });
  
  return { delivered: true, messageId: info.messageId };
}
