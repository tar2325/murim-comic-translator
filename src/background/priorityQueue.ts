interface QueueTask<T> {
  priority: number;
  run: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

/**
 * Concurrency-limited priority queue.
 * Lower priority number runs first (0 = visible on screen, 1 = lookahead pre-fetch).
 */
export class PriorityTaskQueue {
  private readonly queue: QueueTask<unknown>[] = [];
  private activeCount = 0;
  private maxConcurrency: number;

  constructor(maxConcurrency = 2) {
    this.maxConcurrency = Math.max(1, maxConcurrency);
  }

  setMaxConcurrency(limit: number): void {
    this.maxConcurrency = Math.max(1, Math.min(5, Math.floor(limit)));
    this.drain();
  }

  enqueue<T>(priority: number, run: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const task: QueueTask<unknown> = {
        priority,
        run,
        resolve: resolve as (v: unknown) => void,
        reject,
      };
      // Insert before first task with strictly larger priority number
      const insertIdx = this.queue.findIndex((item) => item.priority > priority);
      if (insertIdx === -1) {
        this.queue.push(task);
      } else {
        this.queue.splice(insertIdx, 0, task);
      }
      this.drain();
    });
  }

  private drain(): void {
    while (this.activeCount < this.maxConcurrency && this.queue.length > 0) {
      const next = this.queue.shift();
      if (!next) break;
      this.activeCount += 1;

      next
        .run()
        .then((result) => next.resolve(result))
        .catch((err) => next.reject(err))
        .finally(() => {
          this.activeCount -= 1;
          this.drain();
        });
    }
  }
}
