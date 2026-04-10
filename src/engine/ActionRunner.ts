// ─────────────────────────────────────────────────────────────────────────────
// Action Runner — executes a single action with timeout + retry + circuit breaker
// ─────────────────────────────────────────────────────────────────────────────

import { ActionResult, ActionHandlerResult, PipelineContext } from "./types";
import { ActionRegistry } from "./ActionRegistry";
import { CircuitBreakerRegistry } from "./CircuitBreaker";
import { RetryPolicy, RetryOptions } from "./RetryPolicy";
import { logger } from "../core/utils/logger";

// Which action types use exponential retry (external I/O)
const RETRYABLE_TYPES = new Set(["slack", "discord", "email", "http"]);

// Which action types get their own circuit breaker
const CIRCUIT_PROTECTED_TYPES = new Set(["slack", "discord", "email", "http"]);

export interface RunActionResult {
  actionResult: ActionResult;
  handlerOutput: ActionHandlerResult;
}

export class ActionRunner {
  constructor(
    private readonly registry: ActionRegistry,
    private readonly circuitBreakers: CircuitBreakerRegistry
  ) {}

  async run(
    action: { id: string; type: string; metadata: any },
    context: PipelineContext
  ): Promise<RunActionResult> {
    const started = new Date();
    let retries = 0;

    // 1. Find handler
    const handler = this.registry.get(action.type);
    if (!handler) {
      throw new Error(
        `Unknown action type: "${action.type}". ` +
        `Registered types: [${this.registry.listTypes().join(", ")}]`
      );
    }

    // 2. Choose retry policy
    const retryOpts: RetryOptions = RETRYABLE_TYPES.has(action.type)
      ? RetryPolicy.HTTP
      : RetryPolicy.NONE;

    // 3. Build the core executor function (with timeout)
    const executeWithTimeout = (): Promise<ActionHandlerResult> => {
      const timeout = handler.timeoutMs || 15_000;
      return Promise.race([
        handler.execute(action.metadata as Record<string, any>, context),
        new Promise<never>((_, reject) =>
          setTimeout(() =>
            reject(new Error(`Action "${action.type}" timed out after ${timeout}ms`)),
            timeout
          )
        ),
      ]);
    };

    // 4. Wrap with circuit breaker (if applicable)
    const execute = CIRCUIT_PROTECTED_TYPES.has(action.type)
      ? () => this.circuitBreakers.getOrCreate(action.type).execute(executeWithTimeout)
      : executeWithTimeout;

    // 5. Execute with retry
    let handlerOutput!: ActionHandlerResult;
    try {
      const { result, attempts } = await RetryPolicy.run(
        execute,
        retryOpts,
        (attempt, delay, error) => {
          retries = attempt;
          logger.warn(
            `[ActionRunner] Retry ${attempt}/${retryOpts.maxAttempts} for action "${action.type}" ` +
            `in ${delay}ms. Error: ${error.message}`
          );
        }
      );
      handlerOutput = result;
      retries = 0; // reset if first attempt succeeded
    } catch (error: any) {
      const completed = new Date();
      const duration = completed.getTime() - started.getTime();
      logger.error(`[ActionRunner] Action "${action.type}" failed after ${retries + 1} attempt(s)`, {
        error: error.message,
        actionId: action.id,
      });
      return {
        actionResult: {
          actionId: action.id,
          actionType: action.type,
          status: "failed",
          error: error.message,
          retries,
          startedAt: started,
          completedAt: completed,
          durationMs: duration,
        },
        handlerOutput: { output: null, shouldStop: false },
      };
    }

    const completed = new Date();
    const duration = completed.getTime() - started.getTime();

    const status = handlerOutput.shouldStop ? "skipped" : "success";

    logger.info(
      `[ActionRunner] ✓ "${action.type}" → ${status} in ${duration}ms` +
      (retries > 0 ? ` (after ${retries} retries)` : "")
    );

    return {
      actionResult: {
        actionId: action.id,
        actionType: action.type,
        status,
        result: handlerOutput.output,
        retries,
        startedAt: started,
        completedAt: completed,
        durationMs: duration,
      },
      handlerOutput,
    };
  }
}
