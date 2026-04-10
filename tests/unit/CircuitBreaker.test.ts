import { describe, it, expect, beforeEach } from 'vitest';
import { CircuitBreaker, CircuitBreakerRegistry } from '../../src/engine/CircuitBreaker';

describe('CircuitBreaker', () => {
  let breaker: CircuitBreaker;

  beforeEach(() => {
    breaker = new CircuitBreaker({
      name: 'test-service',
      failureThreshold: 3,
      successThreshold: 2,
      recoveryTimeoutMs: 1000,
    });
  });

  it('should start in closed state', () => {
    expect(breaker.currentState).toBe('closed');
  });

  it('should trip to open after reaching failure threshold', () => {
    for (let i = 0; i < 3; i++) {
      breaker.recordFailure();
    }
    expect(breaker.currentState).toBe('open');
  });

  it('should throw error when circuit is open', async () => {
    for (let i = 0; i < 3; i++) {
      breaker.recordFailure();
    }

    await expect(breaker.execute(async () => 'success')).rejects.toThrow(
      /circuit breaker.*is open/i
    );
  });

  it('should transition to half-open after recovery timeout', async () => {
    for (let i = 0; i < 3; i++) {
      breaker.recordFailure();
    }

    expect(breaker.currentState).toBe('open');

    // Wait for recovery timeout
    await new Promise(resolve => setTimeout(resolve, 1100));

    expect(breaker.currentState).toBe('half-open');
  });

  it('should reset to closed after success threshold in half-open', async () => {
    for (let i = 0; i < 3; i++) {
      breaker.recordFailure();
    }

    await new Promise(resolve => setTimeout(resolve, 1100));
    expect(breaker.currentState).toBe('half-open');

    breaker.recordSuccess();
    breaker.recordSuccess();

    expect(breaker.currentState).toBe('closed');
  });

  it('should execute function successfully when closed', async () => {
    const result = await breaker.execute(async () => 'test-result');
    expect(result).toBe('test-result');
  });

  it('should record failure from executed function', async () => {
    await expect(
      breaker.execute(async () => {
        throw new Error('Test error');
      })
    ).rejects.toThrow('Test error');

    expect(breaker.getStatus().failureCount).toBe(1);
  });

  it('should provide accurate status snapshot', () => {
    breaker.recordFailure();
    breaker.recordFailure();

    const status = breaker.getStatus();
    expect(status).toEqual({
      name: 'test-service',
      state: 'closed',
      failureCount: 2,
      lastFailureAt: expect.any(String),
    });
  });
});

describe('CircuitBreakerRegistry', () => {
  let registry: CircuitBreakerRegistry;

  beforeEach(() => {
    registry = new CircuitBreakerRegistry();
  });

  it('should create new breaker on first access', () => {
    const breaker = registry.getOrCreate('slack');
    expect(breaker).toBeDefined();
  });

  it('should return same breaker on subsequent access', () => {
    const breaker1 = registry.getOrCreate('slack');
    const breaker2 = registry.getOrCreate('slack');
    expect(breaker1).toBe(breaker2);
  });

  it('should provide status for all breakers', () => {
    registry.getOrCreate('slack');
    registry.getOrCreate('discord');

    const allStatuses = registry.getAllStatuses();
    expect(Object.keys(allStatuses)).toHaveLength(2);
    expect(allStatuses.slack).toBeDefined();
    expect(allStatuses.discord).toBeDefined();
  });
});
