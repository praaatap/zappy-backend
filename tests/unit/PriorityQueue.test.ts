import { describe, it, expect } from 'vitest';
import { PriorityQueue } from '../../src/engine/PriorityQueue';

describe('PriorityQueue', () => {
  it('should dequeue items in priority order (Min-Heap)', () => {
    const pq = new PriorityQueue<{ id: number; priority: string; enqueuedAt: Date }>();
    
    pq.enqueue({ id: 3, priority: 'low', enqueuedAt: new Date() });
    pq.enqueue({ id: 1, priority: 'critical', enqueuedAt: new Date() });
    pq.enqueue({ id: 2, priority: 'high', enqueuedAt: new Date() });
    pq.enqueue({ id: 4, priority: 'normal', enqueuedAt: new Date() });

    expect(pq.dequeue()?.id).toBe(1); // Critical first
    expect(pq.dequeue()?.id).toBe(2); // High second
    expect(pq.dequeue()?.id).toBe(4); // Normal third
    expect(pq.dequeue()?.id).toBe(3); // Low last
  });

  it('should maintain FIFO order for same priority items', async () => {
    const pq = new PriorityQueue<{ id: number; priority: string; enqueuedAt: Date }>();
    
    const now = new Date();
    pq.enqueue({ id: 1, priority: 'normal', enqueuedAt: new Date(now.getTime()) });
    pq.enqueue({ id: 2, priority: 'normal', enqueuedAt: new Date(now.getTime() + 10) });

    expect(pq.dequeue()?.id).toBe(1);
    expect(pq.dequeue()?.id).toBe(2);
  });

  it('should return undefined when dequeuing from empty queue', () => {
    const pq = new PriorityQueue();
    expect(pq.dequeue()).toBeUndefined();
  });
});
