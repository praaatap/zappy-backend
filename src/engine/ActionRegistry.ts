// ─────────────────────────────────────────────────────────────────────────────
// Action Registry — pluggable action handlers
// Each handler implements ActionHandler interface, registered by type string
// ─────────────────────────────────────────────────────────────────────────────

import axios from "axios";
import { VM } from "vm2";
import { ActionHandler, ActionHandlerResult, PipelineContext } from "./types";
import { logger } from "../core/utils/logger";
import { aiService } from "../core/services/ai";
import { storageService } from "../core/services/storage";

// ─── Payload interpolation engine ─────────────────────────────────────────────
function interpolate(template: string, ctx: Record<string, any>): string {
  if (typeof template !== "string") return template;
  return template.replace(/\{\{(.*?)\}\}/g, (_, key) => {
    const value = key.trim().split(".").reduce((obj: any, k: string) => obj?.[k], ctx);
    return value !== undefined ? String(value) : "";
  });
}

function interpolateDeep(obj: any, ctx: Record<string, any>): any {
  if (typeof obj === "string") return interpolate(obj, ctx);
  if (Array.isArray(obj)) return obj.map((v) => interpolateDeep(v, ctx));
  if (obj && typeof obj === "object") {
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, interpolateDeep(v, ctx)]));
  }
  return obj;
}

// ─────────────────────────────────────────────────────────────────────────────
// Condition evaluator
// ─────────────────────────────────────────────────────────────────────────────
function evalCondition(payload: Record<string, any>, field: string, operator: string, value: any): boolean {
  const actual = field.split(".").reduce((o: any, k: string) => o?.[k], payload);
  switch (operator) {
    case "eq":         return String(actual) === String(value);
    case "neq":        return String(actual) !== String(value);
    case "gt":         return Number(actual) > Number(value);
    case "gte":        return Number(actual) >= Number(value);
    case "lt":         return Number(actual) < Number(value);
    case "lte":        return Number(actual) <= Number(value);
    case "contains":   return String(actual).includes(String(value));
    case "starts":     return String(actual).startsWith(String(value));
    case "ends":       return String(actual).endsWith(String(value));
    case "exists":     return actual !== undefined && actual !== null;
    case "not_exists": return actual === undefined || actual === null;
    case "in":         return Array.isArray(value) ? value.map(String).includes(String(actual)) : false;
    default:           return false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Built-in action handlers
// ─────────────────────────────────────────────────────────────────────────────

const SlackHandler: ActionHandler = {
  name: "slack",
  timeoutMs: 10_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const m = interpolateDeep(meta, ctx.payload) as Record<string, any>;
    if (!m.webhookUrl) throw new Error("Slack: webhookUrl is required");
    const res = await axios.post(m.webhookUrl, {
      text: m.message || "Zap triggered! 🚀",
      ...(m.blocks ? { blocks: m.blocks } : {}),
    }, { timeout: 8_000 });
    return { output: { delivered: true, status: res.status } };
  },
};

const DiscordHandler: ActionHandler = {
  name: "discord",
  timeoutMs: 10_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const m = interpolateDeep(meta, ctx.payload) as Record<string, any>;
    if (!m.webhookUrl) throw new Error("Discord: webhookUrl is required");
    const res = await axios.post(m.webhookUrl, {
      content: m.message || "Zap triggered! 🚀",
      ...(m.username ? { username: m.username } : {}),
      ...(m.avatar_url ? { avatar_url: m.avatar_url } : {}),
    }, { timeout: 8_000 });
    return { output: { delivered: true, status: res.status } };
  },
};

const EmailHandler: ActionHandler = {
  name: "email",
  timeoutMs: 15_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const m = interpolateDeep(meta, ctx.payload) as Record<string, any>;
    if (!m.to) throw new Error("Email: 'to' field is required");
    const RESEND_API_KEY = process.env.RESEND_API_KEY;
    if (!RESEND_API_KEY) {
      logger.warn("[EmailHandler] RESEND_API_KEY not set — simulating");
      return { output: { simulated: true, to: m.to, subject: m.subject } };
    }
    const res = await axios.post(
      "https://api.resend.com/emails",
      {
        from: `${m.fromName || "Zappy"} <${process.env.RESEND_FROM_EMAIL || "noreply@resend.dev"}>`,
        to: m.to,
        subject: m.subject || "Zappy Notification",
        html: m.body || m.html || "<p>Your zap was triggered.</p>",
        ...(m.replyTo ? { reply_to: m.replyTo } : {}),
      },
      { headers: { Authorization: `Bearer ${RESEND_API_KEY}` }, timeout: 12_000 }
    );
    return { output: { delivered: true, messageId: res.data?.id } };
  },
};

const HttpHandler: ActionHandler = {
  name: "http",
  timeoutMs: 20_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const m = interpolateDeep(meta, ctx.payload) as Record<string, any>;
    if (!m.url) throw new Error("HTTP: 'url' is required");
    const res = await axios({
      url: m.url,
      method: (m.method || "POST").toLowerCase(),
      headers: { "Content-Type": "application/json", ...(m.headers || {}) },
      data: m.body ? (typeof m.body === "string" ? JSON.parse(m.body) : m.body) : undefined,
      params: m.queryParams || undefined,
      timeout: 15_000,
    });
    return { output: { status: res.status, data: res.data } };
  },
};

/**
 * 1. Custom JS Code Handler (Zappy "Code")
 */
const CodeHandler: ActionHandler = {
  name: "code",
  timeoutMs: 30_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const code = meta.code as string;
    if (!code) throw new Error("Code: 'code' snippet is required");
    const vm = new VM({
      timeout: 5000,
      sandbox: { input: ctx.payload, logger: logger, axios: axios, runId: ctx.runId },
    });
    try {
      const script = `(function() { ${code} })()`;
      const result = await vm.run(script);
      return { output: result, updatedPayload: { ...ctx.payload, codeResult: result } };
    } catch (err: any) {
      throw new Error(`Code Action failed: ${err.message}`);
    }
  },
};

/**
 * 2. Persistent Storage Handler (Zappy "Storage")
 */
const StorageHandler: ActionHandler = {
  name: "storage",
  timeoutMs: 5_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const { operation, key, value, ttl } = interpolateDeep(meta, ctx.payload);
    const userId = ctx.userId || "SYSTEM";
    switch (operation) {
      case "set":
        await storageService.set(userId, key, value, ttl);
        return { output: { success: true, key } };
      case "get":
        const saved = await storageService.get(userId, key);
        return { output: { [key]: saved }, updatedPayload: { ...ctx.payload, [key]: saved } };
      case "increment":
        const current = (await storageService.get(userId, key)) || 0;
        const next = Number(current) + (Number(value) || 1);
        await storageService.set(userId, key, next);
        return { output: { [key]: next }, updatedPayload: { ...ctx.payload, [key]: next } };
      default:
        throw new Error(`Storage: unknown operation "${operation}"`);
    }
  },
};

/**
 * 3. Batch/Iterator Handler (Zappy "Loop")
 */
const LoopHandler: ActionHandler = {
  name: "loop",
  timeoutMs: 300_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const items = ctx.payload[meta.itemsPath as string] || meta.items;
    if (!Array.isArray(items)) throw new Error("Loop: 'items' must be an array");
    const loopActions = meta.actions as any[];
    if (!loopActions || !Array.isArray(loopActions)) throw new Error("Loop: 'actions' must be an array");
    
    // We expect agent to be passed via context from ExecutionAgent
    const agent = (ctx as any).agent;
    if (!agent) throw new Error("Loop: ExecutionAgent reference missing in context");

    logger.info(`[LoopHandler] Iterating ${items.length} items in run ${ctx.runId}`);
    const results = [];
    for (let i = 0; i < items.length; i++) {
        const itemContext = { ...ctx, payload: { ...ctx.payload, item: items[i], index: i } };
        const res = await agent.runInternalSteps(loopActions, itemContext);
        results.push(res);
    }
    return { output: { processed: items.length, iterations: results } };
  },
};

/**
 * 4. Sub-Zap Handler (Zappy "Sub-workflow")
 */
const SubZapHandler: ActionHandler = {
  name: "subzap",
  timeoutMs: 10_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const targetZapId = interpolate(meta.zapId, ctx.payload);
    const input = interpolateDeep(meta.input, ctx.payload);
    const agent = (ctx as any).agent;
    if (!agent) throw new Error("SubZap: ExecutionAgent reference missing in context");

    const jobId = await agent.enqueue({ 
      zapId: targetZapId, 
      payload: input, 
      traceId: ctx.traceId, 
      priority: "normal", 
      source: `subzap:${ctx.zapId}` 
    });
    return { output: { subZapJobId: jobId } };
  },
};

const DelayHandler: ActionHandler = {
  name: "delay",
  timeoutMs: 310_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const seconds = Math.min(parseInt(String(meta.seconds || 1)), 300);
    logger.info(`[DelayHandler] Sleeping ${seconds}s in run ${ctx.runId}`);
    await new Promise((r) => setTimeout(r, seconds * 1000));
    return { output: { delayed: seconds } };
  },
};

const ConditionHandler: ActionHandler = {
  name: "condition",
  timeoutMs: 1_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const { field, operator, value } = meta;
    const passed = evalCondition(ctx.payload, field, operator, value);
    if (!passed) return { output: { passed: false, reason: `${field} ${operator} ${value} was false` }, shouldStop: true };
    return { output: { passed: true } };
  },
};

const FilterHandler: ActionHandler = {
  name: "filter",
  timeoutMs: 1_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const { field, operator, value } = meta;
    const passed = evalCondition(ctx.payload, field, operator, value);
    return { output: { passed }, updatedPayload: { ...ctx.payload, _filterPassed: passed } };
  },
};

const TransformHandler: ActionHandler = {
  name: "transform",
  timeoutMs: 1_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const mapping = meta.mapping as Record<string, string> || {};
    const transformed: Record<string, any> = {};
    for (const [newKey, template] of Object.entries(mapping)) {
      transformed[newKey] = interpolate(template, ctx.payload);
    }
    return { output: transformed, updatedPayload: { ...ctx.payload, ...transformed } };
  },
};

const LogHandler: ActionHandler = {
  name: "log",
  timeoutMs: 500,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const message = interpolate(meta.message || "Zap log", ctx.payload);
    logger.info(`[ZapLog] ${message}`, { runId: ctx.runId, zapId: ctx.zapId });
    return { output: { message } };
  },
};

const SetVariableHandler: ActionHandler = {
  name: "set_variable",
  timeoutMs: 1_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const key = meta.key as string;
    const value = interpolate(meta.value, ctx.payload);
    return { output: { key, value }, updatedPayload: { ...ctx.payload, [key]: value } };
  },
};

const AiHandler: ActionHandler = {
  name: "ai",
  timeoutMs: 30_000,
  async execute(meta, ctx): Promise<ActionHandlerResult> {
    const prompt = interpolate(meta.prompt, ctx.payload);
    const response = await aiService.chat({ prompt, traceId: ctx.traceId });
    return { output: { response }, updatedPayload: { ...ctx.payload, aiResponse: response } };
  },
};

export class ActionRegistry {
  private handlers = new Map<string, ActionHandler>();
  register(handler: ActionHandler): void { this.handlers.set(handler.name, handler); }
  get(type: string): ActionHandler | undefined { return this.handlers.get(type); }
  listTypes(): string[] { return Array.from(this.handlers.keys()); }
}

export function createDefaultRegistry(): ActionRegistry {
  const registry = new ActionRegistry();
  [
    SlackHandler, DiscordHandler, EmailHandler, HttpHandler, CodeHandler, 
    StorageHandler, LoopHandler, SubZapHandler, DelayHandler, 
    ConditionHandler, FilterHandler, TransformHandler, LogHandler, 
    SetVariableHandler, AiHandler,
  ].forEach((h) => registry.register(h));
  return registry;
}
