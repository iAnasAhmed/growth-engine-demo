export type PriorityLane = 'confirmation' | 'marketing';

export type QueuedMessage<T> = {
  id: string;
  lane: PriorityLane;
  payload: T;
  enqueuedAt: number;
};

/**
 * Two-lane priority queue: order confirmations always dequeue ahead of marketing sends,
 * while preserving FIFO order within each lane.
 */
export class PriorityMessageQueue<T> {
  private readonly confirmationLane: QueuedMessage<T>[] = [];
  private readonly marketingLane: QueuedMessage<T>[] = [];
  private seq = 0;

  enqueue(lane: PriorityLane, id: string, payload: T): QueuedMessage<T> {
    const item: QueuedMessage<T> = { id, lane, payload, enqueuedAt: ++this.seq };
    if (lane === 'confirmation') {
      this.confirmationLane.push(item);
    } else {
      this.marketingLane.push(item);
    }
    return item;
  }

  dequeue(): QueuedMessage<T> | null {
    return this.confirmationLane.shift() ?? this.marketingLane.shift() ?? null;
  }

  drainAll(): QueuedMessage<T>[] {
    const out: QueuedMessage<T>[] = [];
    let next = this.dequeue();
    while (next) {
      out.push(next);
      next = this.dequeue();
    }
    return out;
  }

  counts(): { confirmation: number; marketing: number; total: number } {
    return {
      confirmation: this.confirmationLane.length,
      marketing: this.marketingLane.length,
      total: this.confirmationLane.length + this.marketingLane.length,
    };
  }
}
