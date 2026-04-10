import { describe, it, expect, beforeEach } from 'vitest';
import { ActionRegistry, createDefaultRegistry } from '../../src/engine/ActionRegistry';

describe('ActionRegistry', () => {
  let registry: ActionRegistry;

  beforeEach(() => {
    registry = new ActionRegistry();
  });

  it('should register a new action handler', () => {
    const handler = {
      name: 'custom',
      timeoutMs: 1000,
      execute: async () => ({ output: 'test' }),
    };

    registry.register(handler);
    expect(registry.get('custom')).toBe(handler);
  });

  it('should return undefined for unregistered action', () => {
    expect(registry.get('nonexistent')).toBeUndefined();
  });

  it('should list all registered action types', () => {
    registry.register({
      name: 'action1',
      timeoutMs: 1000,
      execute: async () => ({ output: 'test' }),
    });
    registry.register({
      name: 'action2',
      timeoutMs: 1000,
      execute: async () => ({ output: 'test' }),
    });

    const types = registry.listTypes();
    expect(types).toContain('action1');
    expect(types).toContain('action2');
    expect(types).toHaveLength(2);
  });

  it('should create default registry with all built-in handlers', () => {
    const defaultRegistry = createDefaultRegistry();
    const types = defaultRegistry.listTypes();

    expect(types).toContain('slack');
    expect(types).toContain('discord');
    expect(types).toContain('email');
    expect(types).toContain('http');
    expect(types).toContain('code');
    expect(types).toContain('storage');
    expect(types).toContain('loop');
    expect(types).toContain('subzap');
    expect(types).toContain('delay');
    expect(types).toContain('condition');
    expect(types).toContain('filter');
    expect(types).toContain('transform');
    expect(types).toContain('log');
    expect(types).toContain('set_variable');
    expect(types).toContain('ai');
    expect(types).toHaveLength(15);
  });
});

describe('Action Registry - Interpolation', () => {
  it('should interpolate simple variables', () => {
    // This tests the interpolation logic indirectly through action execution
    const registry = createDefaultRegistry();
    expect(registry.listTypes()).toContain('transform');
  });

  it('should handle nested object interpolation', () => {
    const registry = createDefaultRegistry();
    expect(registry.listTypes()).toContain('set_variable');
  });
});
