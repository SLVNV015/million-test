export type ItemId = string;

export type Item = {
  id: ItemId;
};

export type PaginatedItems = {
  items: Item[];
  nextOffset: number;
  hasMore: boolean;
  totalMatched: number;
  revision?: number;
};

export type SelectItem = Item & {
  alreadySelected: boolean;
};

export type UnselectItem = Item & {
  removed: boolean;
};

export type ReorderSelectedRequset = {
  selectedId: string;
  targetId: string;
  filterQuery?: unknown;
};
