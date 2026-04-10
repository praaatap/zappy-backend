// ─────────────────────────────────────────────────────────────────────────────
// Priority Queue — Min-heap implementation
// Dequeue order: critical → high → normal → low, then FIFO within each level
// ─────────────────────────────────────────────────────────────────────────────

const PRIORITY_WEIGHT: Record<string, number> = {
  critical: 0,
  high: 1,
  normal: 2,
  low: 3,
};

type Comparable = { priority: string; enqueuedAt: Date };

export class PriorityQueue<T extends Comparable> {
  private heap: T[] = [];

  // Lower score = higher priority
  private score(item: T): number {
    const weight = PRIORITY_WEIGHT[item.priority] ?? 2;
    // Sub-sort by enqueue time within same priority (FIFO)
    return weight * 1e15 + item.enqueuedAt.getTime();
  }

  enqueue(item: T): void {
    this.heap.push(item);
    this.bubbleUp(this.heap.length - 1);
  }

  dequeue(): T | undefined {
    if (this.heap.length === 0) return undefined;
    const top = this.heap[0];
    const last = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  peek(): T | undefined {
    return this.heap[0];
  }

  get size(): number {
    return this.heap.length;
  }

  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  toArray(): T[] {
    return [...this.heap];
  }

  private bubbleUp(i: number): void {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.score(this.heap[i]) < this.score(this.heap[parent])) {
        [this.heap[i], this.heap[parent]] = [this.heap[parent], this.heap[i]];
        i = parent;
      } else {
        break;
      }
    }
  }

  private sinkDown(i: number): void {
    const n = this.heap.length;
    while (true) {
      let best = i;
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      if (left < n && this.score(this.heap[left]) < this.score(this.heap[best])) best = left;
      if (right < n && this.score(this.heap[right]) < this.score(this.heap[best])) best = right;
      if (best === i) break;
      [this.heap[i], this.heap[best]] = [this.heap[best], this.heap[i]];
      i = best;
    }
  }
}
