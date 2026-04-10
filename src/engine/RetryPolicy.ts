// ─────────────────────────────────────────────────────────────────────────────
// Retry Policy — Jittered exponential backoff
// ─────────────────────────────────────────────────────────────────────────────

export interface RetryOptions {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
  jitter: boolean;
  retryOn?: (error: Error) => boolean; // optional filter — only retry certain errors
}

export class RetryPolicy {
  // ─── Preset policies ───────────────────────────────────────────────────────

  /** Standard: 3 attempts, 1s → 8s with jitter */
  static readonly DEFAULT: RetryOptions = {
    maxAttempts: 3,
    initialDelayMs: 1_000,
    maxDelayMs: 30_000,
    backoffMultiplier: 2,
    jitter: true,
  };

  /** Aggressive: 5 attempts, 500ms → 60s with jitter */
  static readonly AGGRESSIVE: RetryOptions = {
    maxAttempts: 5,
    initialDelayMs: 500,
    maxDelayMs: 60_000,
    backoffMultiplier: 2.5,
    jitter: true,
  };

  /** No retry — fail fast */
  static readonly NONE: RetryOptions = {
    maxAttempts: 1,
    initialDelayMs: 0,
    maxDelayMs: 0,
    backoffMultiplier: 1,
    jitter: false,
  };

  /** For HTTP / external webhooks: 2 quick retries */
  static readonly HTTP: RetryOptions = {
    maxAttempts: 2,
    initialDelayMs: 2_000,
    maxDelayMs: 10_000,
    backoffMultiplier: 2,
    jitter: true,
    retryOn: (err) => {
      const msg = err.message.toLowerCase();
      // Retry on network errors and 5xx, not 4xx
      return msg.includes("econnrefused") || msg.includes("timeout") || msg.includes("5");
    },
  };

  // ─── Calculate delay for attempt N (1-based) ──────────────────────────────
  static delayMs(attempt: number, opts: RetryOptions): number {
    const base = opts.initialDelayMs * Math.pow(opts.backoffMultiplier, attempt - 1);
    const capped = Math.min(base, opts.maxDelayMs);
    if (!opts.jitter) return capped;
    // ±30% jitter to prevent thundering herd
    return Math.floor(capped * (0.7 + Math.random() * 0.6));
  }

  // ─── Execute fn with retry ─────────────────────────────────────────────────
  static async run<T>(
    fn: () => Promise<T>,
    opts: RetryOptions = RetryPolicy.DEFAULT,
    onRetry?: (attempt: number, delay: number, error: Error) => void
  ): Promise<{ result: T; attempts: number }> {
    let lastError!: Error;

    for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
      try {
        const result = await fn();
        return { result, attempts: attempt };
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));

        // Check if we should even retry this error
        if (opts.retryOn && !opts.retryOn(lastError)) throw lastError;

        if (attempt === opts.maxAttempts) break;

        const delay = RetryPolicy.delayMs(attempt, opts);
        onRetry?.(attempt, delay, lastError);
        await new Promise((r) => setTimeout(r, delay));
      }
    }

    throw lastError;
  }
}
