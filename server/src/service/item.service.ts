import { Queue } from "../queue/queue.js";
import { Storage } from "../storage/storage.js";
import { PaginatedItems, SelectItem, UnselectItem } from "../types.js";
import { FlushResult, QueueTask } from "../queue/queue.types.js";

export class ItemService {
  private readonly _storage: Storage;
  private readonly _longQueue: Queue;
  private readonly _shortQueue: Queue;

  constructor(storage: Storage, sortedQueue: Queue, longQueue: Queue) {
    this._storage = storage;
    this._longQueue = longQueue;
    this._shortQueue = sortedQueue;
  }

  async getAvailableItems(
    query: string,
    offset: number,
    limit: number,
  ): Promise<PaginatedItems> {
    const task: QueueTask<
      { query: string; offset: number; limit: number },
      PaginatedItems
    > = {
      id: Date.now().toString(),
      type: "getAvailable",
      payload: { query, offset, limit },
      handler: async () => {
        return this._storage.getAvailableItems(query, offset, limit);
      },
    };
    return (await this._shortQueue.add(task as QueueTask)) as PaginatedItems;
  }
  async getSelectedItems(
    query: string,
    offset: number,
    limit: number,
  ): Promise<PaginatedItems> {
    const task: QueueTask<
      { query: string; offset: number; limit: number },
      PaginatedItems
    > = {
      id: Date.now().toString(),
      type: "getSelected",
      payload: { query, offset, limit },
      handler: async () => {
        return this._storage.getSelectedItems(query, offset, limit);
      },
    };
    return (await this._shortQueue.add(task as QueueTask)) as PaginatedItems;
  }
  async addItem(id: string) {
    return this._longQueue.add({
      id,
      type: "add",
      handler: async (task) => {
        return this._storage.addItem(task.id);
      },
    });
  }
  async selectItem(id: string): Promise<SelectItem> {
    return (await this._shortQueue.add({
      id,
      type: "select",
      handler: async (task) => {
        return this._storage.selectItem(task.id);
      },
    })) as SelectItem;
  }
  async unselectItem(id: string): Promise<UnselectItem> {
    return (await this._shortQueue.add({
      id,
      type: "unselect",
      handler: async (task) => {
        return this._storage.unselectItem(task.id);
      },
    })) as Promise<UnselectItem>;
  }

  async reorderSelectedItems(selectedId: string, targetId: string) {
    return await await this._shortQueue.add({
      id: selectedId,
      type: "reorderSelected",
      handler: async (task) => {
        return this._storage.reorderSelected({
          selectedId: task.id,
          targetId,
        });
      },
    });
  }
}
