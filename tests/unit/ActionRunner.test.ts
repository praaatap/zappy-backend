import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ActionRunner } from '../../src/engine/ActionRunner';
import { ActionRegistry } from '../../src/engine/ActionRegistry';
import { CircuitBreakerRegistry } from '../../src/engine/CircuitBreaker';
import { PipelineContext } from '../../src/engine/types';

describe('ActionRunner', () => {
  let runner: ActionRunner;
  let registry: ActionRegistry;
  let circuitBreakers: CircuitBreakerRegistry;
  let mockContext: PipelineContext;

  beforeEach(() => {
    registry = new ActionRegistry();
    circuitBreakers = new CircuitBreakerRegistry();
    runner = new ActionRunner(registry, circuitBreakers);

    mockContext = {
      payload: { test: 'data' },
      traceId: 'test-trace-id',
      runId: 'test-run-id',
      zapId: 'test-zap-id',
      zapName: 'Test Zap',
      stepIndex: 0,
      trace: [],
      metadata: {},
      userId: 'test-user',
    };
  });

  it('should execute a registered action successfully', async () => {
    // Register a simple mock action
    registry.register({
      name: 'mock',
      timeoutMs: 1000,
      execute: async (meta, ctx) => ({
        output: { result: 'success', input: meta },
      }),
    });

    const action = {
      id: 'action-1',
      type: 'mock',
      metadata: { key: 'value' },
    };

    const result = await runner.run(action, mockContext);

    expect(result.actionResult.status).toBe('success');
    expect(result.actionResult.actionType).toBe('mock');
    expect(result.handlerOutput.output).toEqual({ result: 'success', input: { key: 'value' } });
  });

  it('should throw error for unregistered action type', async () => {
    const action = {
      id: 'action-2',
      type: 'nonexistent',
      metadata: {},
    };

    await expect(runner.run(action, mockContext)).rejects.toThrow(
      /unknown action type/i
    );
  });

  it('should handle action timeout', async () => {
    registry.register({
      name: 'slow',
      timeoutMs: 100,
      execute: async () => {
        await new Promise(resolve => setTimeout(resolve, 5000));
        return { output: 'done' };
      },
    });

    const action = {
      id: 'action-3',
      type: 'slow',
      metadata: {},
    };

    const result = await runner.run(action, mockContext);
    expect(result.actionResult.status).toBe('failed');
    expect(result.actionResult.error).toMatch(/timed out/i);
  });

  it('should track action execution duration', async () => {
    registry.register({
      name: 'timed',
      timeoutMs: 1000,
      execute: async () => {
        await new Promise(resolve => setTimeout(resolve, 50));
        return { output: 'done' };
      },
    });

    const action = {
      id: 'action-4',
      type: 'timed',
      metadata: {},
    };

    const result = await runner.run(action, mockContext);
    expect(result.actionResult.durationMs).toBeGreaterThanOrEqual(40);
    expect(result.actionResult.durationMs).toBeLessThan(200);
  });

  it('should handle shouldStop flag from action', async () => {
    registry.register({
      name: 'stopper',
      timeoutMs: 1000,
      execute: async () => ({
        output: { stopped: true },
        shouldStop: true,
      }),
    });

    const action = {
      id: 'action-5',
      type: 'stopper',
      metadata: {},
    };

    const result = await runner.run(action, mockContext);
    expect(result.actionResult.status).toBe('skipped');
    expect(result.handlerOutput.shouldStop).toBe(true);
  });

  it('should return retries count on failure', async () => {
    registry.register({
      name: 'failing',
      timeoutMs: 1000,
      execute: async () => {
        throw new Error('Intentional failure');
      },
    });

    const action = {
      id: 'action-6',
      type: 'failing',
      metadata: {},
    };

    const result = await runner.run(action, mockContext);
    expect(result.actionResult.status).toBe('failed');
    expect(result.actionResult.error).toBe('Intentional failure');
    expect(result.actionResult.retries).toBe(0); // No retries for this type
  });
});
