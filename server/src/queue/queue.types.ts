export type Task<T = unknown> = {
  id: string;
  type: string;
  payload?: T;
};
export type QueueTask<T = unknown, R = unknown> = Task<T> & {
  handler: (task: Task<T>) => Promise<R>;
};

export type SettledResult<R = unknown> =
  | {
      id: string;
      type: string;
      status: "fulfilled";
      value: R;
    }
  | {
      id: string;
      type: string;
      status: "rejected";
      reason: unknown;
    };

export type FlushResult<R> = {
  type: string;
  tickTs: Date;
  items: SettledResult<R>[];
};

export type QueueEntry<T = unknown, R = unknown> = {
  key: string;
  task: QueueTask<T, R>;
  promise: Promise<R>;
  resolve: (value: R) => void;
  reject: (reason?: unknown) => void;
};

export type TypeWaiter<R> = {
  resolve: (value: FlushResult<R>) => void;
  reject: (reason?: unknown) => void;
};

export interface Queue<T = unknown, R = unknown> {
  add(task: QueueTask<T, R>): Promise<R>;
  waitForType(type: string): Promise<FlushResult<R>>;
  has(type: string, id: string): boolean;
  size(): number;
  stop(): Promise<void>;
  flush(): Promise<void>;
}
