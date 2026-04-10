// ─────────────────────────────────────────────────────────────────────────────
// Zappy Execution Engine — Shared Types
// ─────────────────────────────────────────────────────────────────────────────

export type ActionType =
  | "slack" | "discord" | "email" | "http"
  | "delay" | "condition" | "filter" | "transform"
  | "log" | "set_variable" | "ai" | "code" | "storage" | "loop" | "subzap";

export type TriggerType = "webhook" | "schedule" | "manual" | "github";

export type RunStatus = "pending" | "queued" | "running" | "success" | "failed" | "cancelled";

export type Priority = "low" | "normal" | "high" | "critical";

// ─── Execution Job (what goes into the queue) ─────────────────────────────────
export interface ExecutionJob {
  jobId: string;
  traceId: string;                   // correlation ID for logging
  zapId: string;
  runId?: string;                     // pre-created DB run ID (for retries)
  payload: Record<string, any>;
  priority: Priority;
  enqueuedAt: Date;
  retryCount: number;                 // how many times this job was retried
  maxRetries: number;
  source: "webhook" | "schedule" | "manual" | "retry" | "worker" | string;
}

// ─── Per-action result ────────────────────────────────────────────────────────
export interface ActionResult {
  actionId: string;
  actionType: string;
  status: "success" | "skipped" | "failed";
  result?: any;
  error?: string;
  retries: number;
  startedAt: Date;
  completedAt: Date;
  durationMs: number;
}

// ─── Execution trace step ─────────────────────────────────────────────────────
export interface TraceStep {
  stepIndex: number;
  actionId: string;
  actionType: string;
  status: "success" | "skipped" | "failed";
  inputSnapshot: Record<string, any>;   // payload before this action
  outputSnapshot?: Record<string, any>; // payload after (if transform/set_var)
  result?: any;
  error?: string;
  durationMs: number;
  retries: number;
  timestamp: string;
}

// ─── Full execution trace (stored in zapRuns.actionResults) ──────────────────
export interface ExecutionTrace {
  runId: string;
  zapId: string;
  zapName: string;
  triggerPayload: Record<string, any>;
  finalPayload: Record<string, any>;
  steps: TraceStep[];
  overallStatus: RunStatus;
  startedAt: string;
  completedAt?: string;
  totalDurationMs?: number;
}

// ─── Pluggable action handler interface ──────────────────────────────────────
export interface ActionHandlerResult {
  output: any;
  updatedPayload?: Record<string, any>; // if action should reshape pipeline context
  shouldStop?: boolean;                  // if action wants to halt execution (condition)
}

export interface ActionHandler {
  name: string;
  timeoutMs: number;                    // default timeout for this action type
  execute(
    metadata: Record<string, any>,
    context: PipelineContext
  ): Promise<ActionHandlerResult>;
}

// ─── Mutable pipeline context flowing between actions ─────────────────────────
export interface PipelineContext {
  payload: Record<string, any>;         // the current mutable payload
  traceId: string;                     // correlation ID
  runId: string;
  zapId: string;
  zapName: string;
  stepIndex: number;
  trace: TraceStep[];
  metadata: Record<string, any>;        // user-defined zap-level metadata
  userId: string;
  agent?: any;
}

// ─── Live agent stats ─────────────────────────────────────────────────────────
export interface AgentStats {
  status: "running" | "stopped";
  uptime: number;
  queueDepth: number;
  currentlyRunning: number;
  totalProcessed: number;
  totalSucceeded: number;
  totalFailed: number;
  avgDurationMs: number;
  circuitBreakers: Record<string, {
    state: "closed" | "open" | "half-open";
    failureCount: number;
  }>;
}
