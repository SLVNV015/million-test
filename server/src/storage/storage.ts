import {
  Item,
  PaginatedItems,
  ReorderSelectedRequset,
  SelectItem,
  UnselectItem,
} from "../types.js";

export interface Storage {
  getAvailableItems(
    query: string,
    offset: number,
    limit: number,
  ): PaginatedItems;
  getSelectedItems(
    query: string,
    offset: number,
    limit: number,
  ): PaginatedItems;
  addItem(id: string): Item;
  selectItem(id: string): SelectItem;
  unselectItem(id: string): UnselectItem;
  reorderSelected(dto: ReorderSelectedRequset): void;
}
