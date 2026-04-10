// ─────────────────────────────────────────────────────────────────────────────
// Execution Agent — Production-grade zap execution orchestrator
//
// Responsibilities:
//   1. Accepts execution jobs via enqueue()
//   2. Processes jobs ordered by priority (critical → low) using a heap queue
//   3. Throttles concurrency (max N parallel zap runs)
//   4. Prevents duplicate concurrent runs of the same zap (per-zap lock)
//   5. Recovers pending DB runs on startup
//   6. Records a full execution trace per run
//   7. Updates zap counters (totalRuns, successRuns, failedRuns)
//   8. Exposes stats for the /agent API endpoint
// ─────────────────────────────────────────────────────────────────────────────

import { v4 as uuidv4 } from "uuid";
import { eq, and } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import { asc } from "drizzle-orm";

import { db } from "../core/config/db";
import { zaps, actions, zapRuns } from "../db/schema";
import { logger } from "../core/utils/logger";
import { zapQueue } from "../core/queues/zapQueue";

import { PriorityQueue } from "./PriorityQueue";
import { CircuitBreakerRegistry } from "./CircuitBreaker";
import { ActionRegistry, createDefaultRegistry } from "./ActionRegistry";
import { ActionRunner } from "./ActionRunner";
import {
  ExecutionJob,
  Priority,
  AgentStats,
  PipelineContext,
  TraceStep,
  ActionResult,
  RunStatus,
} from "./types";

// ─── Timing constants ─────────────────────────────────────────────────────────
const POLL_INTERVAL_MS = 1_000;          // internal tick rate
const DB_RECOVERY_INTERVAL_MS = 30_000;  // how often to scan DB for stuck pendingRuns
const MAX_CONCURRENT = 10;               // max parallel zap runs
const MAX_CONCURRENT_PER_ZAP = 1;       // a single zap can only run once at a time

export class ExecutionAgent {
  // ─── Infrastructure ────────────────────────────────────────────────────────
  private readonly registry: ActionRegistry;
  private readonly circuitBreakers = new CircuitBreakerRegistry();
  private readonly runner: ActionRunner;

  // ─── State ─────────────────────────────────────────────────────────────────
  private running = false;
  private startedAt: Date | null = null;

  // ─── Metrics ───────────────────────────────────────────────────────────────
  private totalProcessed = 0;
  private totalSucceeded = 0;
  private totalFailed = 0;
  private totalDurationMs = 0;

  constructor(customRegistry?: ActionRegistry) {
    this.registry = customRegistry ?? createDefaultRegistry();
    this.runner = new ActionRunner(this.registry, this.circuitBreakers);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Public API
  // ─────────────────────────────────────────────────────────────────────────────

  /** Start the agent */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.startedAt = new Date();
    logger.info("⚙️  ExecutionAgent started (BullMQ Mode)");
  }

  /** Stop the agent */
  stop(): void {
    this.running = false;
    logger.info("⚙️  ExecutionAgent stopped");
  }

  /** Schedule a zap for execution via BullMQ */
  async enqueue(options: {
    zapId: string;
    payload?: Record<string, any>;
    priority?: Priority;
    source?: ExecutionJob["source"];
    runId?: string;
    traceId?: string;
  }): Promise<string> {
    const runId = options.runId ?? uuidv4();
    const traceId = options.traceId ?? uuidv4();

    // 1. Ensure run exists in DB
    if (!options.runId) {
      await db.insert(zapRuns).values({
        id: runId,
        zapId: options.zapId,
        triggerPayload: options.payload ?? {},
        actionResults: [],
        status: "pending",
        startedAt: new Date(),
      });
    }

    // 2. Add to BullMQ
    await zapQueue.add(
      `zap-${options.zapId}-${runId}`,
      { zapId: options.zapId, payload: options.payload, runId, traceId },
      { priority: options.priority === "high" ? 1 : 10 }
    );

    logger.info(`⚙️  Enqueued job for Zap ${options.zapId} in BullMQ`, { traceId, runId });
    return runId;
  }

  /** Get live agent statistics */
  getStats(): AgentStats {
    const uptime = this.startedAt ? Date.now() - this.startedAt.getTime() : 0;
    const avgDurationMs = this.totalProcessed > 0
      ? Math.round(this.totalDurationMs / this.totalProcessed)
      : 0;

    const cbStatuses: Record<string, any> = {};
    const allCBs = this.circuitBreakers.getAllStatuses();
    for (const [name, status] of Object.entries(allCBs)) {
      cbStatuses[name] = { state: status.state, failureCount: status.failureCount };
    }

    return {
      status: this.running ? "running" : "stopped",
      uptime,
      queueDepth: 0, // BullMQ handles depth now
      currentlyRunning: 0,
      totalProcessed: this.totalProcessed,
      totalSucceeded: this.totalSucceeded,
      totalFailed: this.totalFailed,
      avgDurationMs,
      circuitBreakers: cbStatuses,
    };
  }

  /** Register a custom action handler */
  registerAction(handler: Parameters<ActionRegistry["register"]>[0]): void {
    this.registry.register(handler);
  }

  /** Main execution entry point for Workers */
  async execute(zapId: string, payload: any, runId: string, traceId: string): Promise<void> {
    const startTime = Date.now();
    logger.info(`⚙️  [Agent] Starting execution for Zap ${zapId}`, { traceId, runId });

    // 1. Load zap + ordered actions from DB
    const zap = await db.query.zaps.findFirst({
      where: eq(zaps.id, zapId),
      with: {
        actions: { orderBy: [asc(actions.sortingOrder)] },
      },
    });

    if (!zap) {
      logger.warn(`⚙️  [Agent] Zap ${zapId} not found — skipping`, { traceId });
      return;
    }

    if (zap.status !== "active") {
      logger.warn(`⚙️  [Agent] Zap ${zapId} is not active — skipping`, { traceId });
      await this.failPendingRun(runId, "Zap is not active");
      return;
    }

    // 2. Mark as running
    await db.update(zapRuns)
      .set({ status: "running" })
      .where(eq(zapRuns.id, runId));

    // 3. Build pipeline context
    const context: PipelineContext = {
      payload: { ...payload },
      traceId,
      runId,
      zapId: zap.id,
      zapName: zap.name,
      stepIndex: 0,
      trace: [],
      metadata: {},
      userId: zap.userId || "SYSTEM",
      agent: this,
    };

    const actionResults: ActionResult[] = [];
    let overallSuccess = true;
    let errorMessage: string | undefined;

    // 4. Sequential Execution via internal helper
    const result = await this.runInternalSteps(zap.actions, context);
    overallSuccess = result.overallSuccess;
    errorMessage = result.errorMessage;
    actionResults.push(...result.actionResults);

    const durationMs = Date.now() - startTime;
    const finalStatus: RunStatus = overallSuccess ? "success" : "failed";

    // 5. Persist final run record
    await db
      .update(zapRuns)
      .set({
        status: finalStatus,
        actionResults,
        ...(errorMessage ? { errorMessage } : {}),
        completedAt: new Date(),
        durationMs,
      })
      .where(eq(zapRuns.id, runId));

    // 6. Update denormalized zap counters (for fast stats queries)
    await db
      .update(zaps)
      .set({
        totalRuns: (zap.totalRuns ?? 0) + 1,
        successRuns: overallSuccess ? (zap.successRuns ?? 0) + 1 : (zap.successRuns ?? 0),
        failedRuns: overallSuccess ? (zap.failedRuns ?? 0) : (zap.failedRuns ?? 0) + 1,
        lastRunAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(zaps.id, zapId));

    // 7. Update agent metrics
    this.totalProcessed++;
    this.totalDurationMs += durationMs;
    if (overallSuccess) this.totalSucceeded++;
    else this.totalFailed++;

    const emoji = overallSuccess ? "✅" : "❌";
    logger.info(
      `${emoji} [Agent] Execution complete for Zap ${zapId} — ` +
      `Run ${runId} | ${finalStatus.toUpperCase()} | ${durationMs}ms`,
      { traceId, finalStatus, durationMs }
    );
  }

  /**
   * Internal Step Runner
   * Executes a list of actions sequentially. Used by both the main engine
   * and the Loop/Switch handlers for nested logic.
   */
  async runInternalSteps(
    steps: any[],
    context: PipelineContext
  ): Promise<{ overallSuccess: boolean; errorMessage?: string; actionResults: ActionResult[] }> {
    const results: ActionResult[] = [];
    let overallSuccess = true;
    let errorMessage: string | undefined;

    for (const action of steps) {
      context.stepIndex = action.sortingOrder || 0;

      const { actionResult, handlerOutput } = await this.runner.run(action, context);
      results.push(actionResult);

      if (handlerOutput.updatedPayload) {
        context.payload = handlerOutput.updatedPayload;
      }

      if (handlerOutput.shouldStop || actionResult.status === "failed") {
        if (actionResult.status === "failed") {
          overallSuccess = false;
          errorMessage = actionResult.error;
        }
        break;
      }
    }

    return { overallSuccess, errorMessage, actionResults: results };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Internal — Mark a pending run as failed
  // ─────────────────────────────────────────────────────────────────────────────

  private async failPendingRun(runId: string | undefined, reason: string): Promise<void> {
    if (!runId) return;
    await db.update(zapRuns)
      .set({ status: "failed", errorMessage: reason, completedAt: new Date(), durationMs: 0 })
      .where(eq(zapRuns.id, runId));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Singleton — shared instance across the entire process
// ─────────────────────────────────────────────────────────────────────────────
export const agent = new ExecutionAgent();
