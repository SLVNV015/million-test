import { Queue } from "./queue.types.js";
import {
  QueueTask,
  FlushResult,
  QueueEntry,
  TypeWaiter,
  SettledResult,
} from "./queue.types.js";

export type QueueOptions = {
  batchSize: number;
  flushIntervalMs: number;
};
export class QueueImpl<T = unknown, R = unknown> implements Queue<T, R> {
  private readonly _flushIntervalMs: number;
  private readonly _entries = new Map<string, QueueEntry<T, R>>();

  // порядок очереди на следующий flush FIFO
  private _order: string[] = [];
  private readonly _typeWriters = new Map<string, TypeWaiter<R>[]>();

  private _timer: NodeJS.Timeout | null = null;
  private _activeFlushPromise: Promise<void> | null = null;
  private _isStopped = false;
  private _batchSize: number;

  constructor(options: QueueOptions) {
    this._flushIntervalMs = options.flushIntervalMs;
    this._batchSize = options.batchSize;
  }

  async add(task: QueueTask<T, R>): Promise<R> {
    if (this._isStopped) {
      return Promise.reject(new Error("Queue is stopped"));
    }

    const key = this._getKey(task.id, task.type);
    const existing = this._entries.get(key);
    if (existing) {
      return existing.promise;
    }

    let resolve!: (value: R) => void;
    let reject!: (reason?: unknown) => void;

    const promise = new Promise<R>((res, rej) => {
      resolve = res;
      reject = rej;
    });

    this._entries.set(key, {
      key,
      task: {
        id: task.id,
        type: task.type,
        payload: task.payload as T,
        handler: task.handler,
      },
      promise,
      resolve,
      reject,
    });
    this._order.push(key);

    this._ensureTimer();
    return promise;
  }
  async waitForType(type: string): Promise<FlushResult<R>> {
    if (this._isStopped) {
      return Promise.reject(new Error("Queue is stopped"));
    }

    return new Promise<FlushResult<R>>((res, rej) => {
      const list = this._typeWriters.get(type) || [];
      list.push({ resolve: res, reject: rej });
      this._typeWriters.set(type, list);
      this._ensureTimer();
    });
  }
  has(type: string, id: string): boolean {
    return this._entries.has(this._getKey(id, type));
  }
  size(): number {
    return this._order.length;
  }
  async stop(): Promise<void> {
    this._isStopped = true;
    this._clearTimer();

    await this.flush();

    for (const [_, waiters] of this._typeWriters) {
      for (const waiter of waiters) {
        waiter.reject(new Error("Queue is stopped"));
      }
    }
    this._typeWriters.clear();
  }

  async flush(): Promise<void> {
    if (this._activeFlushPromise) {
      return this._activeFlushPromise;
    }

    this._activeFlushPromise = this._flushOnce();

    try {
      await this._activeFlushPromise;
    } finally {
      this._activeFlushPromise = null;
    }
  }

  private _getKey(id: string, type: string) {
    return `${type}:${id}`;
  }

  private _ensureTimer(): void {
    if (this._timer) return;

    this._timer = setTimeout(() => {
      this._timer = null;

      void this.flush().catch((err) => {
        console.error("Flush timer error:", err);
      });
    }, this._flushIntervalMs);
  }

  private _clearTimer(): void {
    if (!this._timer) return;
    clearTimeout(this._timer);
    this._timer = null;
  }

  private async _flushOnce(): Promise<void> {
    if (this._order.length === 0) {
      return Promise.resolve();
    }

    const timestamp = new Date();
    const snapshot = this._order.slice(0, this._batchSize);
    this._order = this._order.slice(this._batchSize);

    const typeWaitersForTick = new Map<string, TypeWaiter<R>[]>();
    for (const [type, waiters] of this._typeWriters) {
      if (waiters.length > 0) {
        typeWaitersForTick.set(type, waiters);
      }
    }

    for (const type of typeWaitersForTick.keys()) {
      this._typeWriters.set(type, []);
    }

    const entries = snapshot
      .map((key) => this._entries.get(key))
      .filter((entry): entry is QueueEntry<T, R> => Boolean(entry));

    if (entries.length === 0) {
      return Promise.resolve();
    }

    const grouped = new Map<string, QueueEntry<T, R>[]>();
    for (const entry of entries) {
      const type = entry.task.type;
      const list = grouped.get(type) || [];
      list.push(entry);
      grouped.set(type, list);
    }

    const typeResult = new Map<string, SettledResult<R>[]>();

    await Promise.allSettled(
      entries.map(async (entry) => {
        try {
          const value = await entry.task.handler({
            id: entry.task.id,
            type: entry.task.type,
            payload: entry.task.payload,
          });

          entry.resolve(value as R);

          const list = typeResult.get(entry.task.type) ?? [];
          list.push({
            id: entry.task.id,
            type: entry.task.type,
            status: "fulfilled",
            value: value as R,
          });
          typeResult.set(entry.task.type, list);
        } catch (error) {
          entry.reject(error);
          const list = typeResult.get(entry.task.type) ?? [];
          list.push({
            id: entry.task.id,
            type: entry.task.type,
            status: "rejected",
            reason: error,
          });
          typeResult.set(entry.task.type, list);
        } finally {
          this._entries.delete(entry.key);
        }
      }),
    );

    for (const [type, list] of typeResult) {
      const flushResult: FlushResult<R> = {
        type,
        items: list,
        tickTs: timestamp,
      };
      const waiters = typeWaitersForTick.get(type);

      if (!waiters) {
        continue;
      }

      for (const waiter of waiters) {
        waiter.resolve(flushResult);
      }
    }

    for (const [type, waiters] of typeWaitersForTick) {
      if (typeResult.has(type)) {
        continue;
      }

      const current = this._typeWriters.get(type) || [];
      this._typeWriters.set(type, [...waiters, ...current]);
    }

    // Если в очереди остались элементы, планируем следующий flush
    if (this._order.length > 0 && !this._isStopped) {
      this._activeFlushPromise = null;
      this._ensureTimer();
    } else {
      this._activeFlushPromise = null;
    }
  }
}
