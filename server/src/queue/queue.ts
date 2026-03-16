import { FlushResult, QueueTask } from "./queue.types.js";

export interface Queue<T = unknown, R = unknown> {
  add(task: QueueTask<T, R>): Promise<R>;
  waitForType(type: string): Promise<FlushResult<R>>;
  has(type: string, id: string): boolean;
  size(): number;
  stop(): Promise<void>;
  flush(): Promise<void>;
}
