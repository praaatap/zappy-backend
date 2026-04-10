// ─────────────────────────────────────────────────────────────────────────────
// Circuit Breaker — State machine per service/action type
// States: closed (normal) → open (failing) → half-open (probing)
// ─────────────────────────────────────────────────────────────────────────────

export type CircuitState = "closed" | "open" | "half-open";

export interface CircuitBreakerConfig {
  failureThreshold: number;        // failures before tripping OPEN
  successThreshold: number;        // successes in half-open to return to CLOSED
  recoveryTimeoutMs: number;       // ms to wait before trying half-open
  name: string;
}

export class CircuitBreaker {
  private state: CircuitState = "closed";
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime: number = 0;
  private readonly cfg: CircuitBreakerConfig;

  constructor(config: Partial<CircuitBreakerConfig> & { name: string }) {
    this.cfg = {
      failureThreshold: config.failureThreshold ?? 5,
      successThreshold: config.successThreshold ?? 2,
      recoveryTimeoutMs: config.recoveryTimeoutMs ?? 60_000,
      name: config.name,
    };
  }

  get currentState(): CircuitState {
    this.transitionIfRecovered();
    return this.state;
  }

  // ─── Execute with circuit protection ────────────────────────────────────────
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.transitionIfRecovered();

    if (this.state === "open") {
      const remaining = Math.ceil(
        (this.cfg.recoveryTimeoutMs - (Date.now() - this.lastFailureTime)) / 1000
      );
      throw new Error(
        `Circuit breaker '${this.cfg.name}' is OPEN — service unavailable. ` +
        `Retrying in ~${Math.max(0, remaining)}s.`
      );
    }

    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (err) {
      this.recordFailure();
      throw err;
    }
  }

  // ─── Manual overrides ────────────────────────────────────────────────────────
  recordSuccess(): void {
    if (this.state === "half-open") {
      this.successCount++;
      if (this.successCount >= this.cfg.successThreshold) {
        this.reset();
      }
    } else if (this.state === "closed") {
      this.failureCount = Math.max(0, this.failureCount - 1); // decay on success
    }
  }

  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.state === "half-open" || this.failureCount >= this.cfg.failureThreshold) {
      this.trip();
    }
  }

  // ─── State transitions ───────────────────────────────────────────────────────
  private trip(): void {
    this.state = "open";
    this.successCount = 0;
  }

  private reset(): void {
    this.state = "closed";
    this.failureCount = 0;
    this.successCount = 0;
  }

  private transitionIfRecovered(): void {
    if (
      this.state === "open" &&
      Date.now() - this.lastFailureTime >= this.cfg.recoveryTimeoutMs
    ) {
      this.state = "half-open";
      this.successCount = 0;
    }
  }

  // ─── Status snapshot ─────────────────────────────────────────────────────────
  getStatus(): { name: string; state: CircuitState; failureCount: number; lastFailureAt?: string } {
    this.transitionIfRecovered();
    return {
      name: this.cfg.name,
      state: this.state,
      failureCount: this.failureCount,
      lastFailureAt: this.lastFailureTime ? new Date(this.lastFailureTime).toISOString() : undefined,
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Circuit Breaker Registry — one breaker per action type
// ─────────────────────────────────────────────────────────────────────────────
export class CircuitBreakerRegistry {
  private breakers = new Map<string, CircuitBreaker>();

  getOrCreate(name: string, config?: Partial<CircuitBreakerConfig>): CircuitBreaker {
    if (!this.breakers.has(name)) {
      this.breakers.set(name, new CircuitBreaker({ name, ...config }));
    }
    return this.breakers.get(name)!;
  }

  getAllStatuses(): Record<string, ReturnType<CircuitBreaker["getStatus"]>> {
    const result: Record<string, any> = {};
    for (const [name, breaker] of this.breakers.entries()) {
      result[name] = breaker.getStatus();
    }
    return result;
  }
}
