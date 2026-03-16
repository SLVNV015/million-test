export type ItemId = string;

export type Item = {
  id: ItemId;
};

export type PaginatedResponse = {
  items: Item[];
  nextOffset: number;
  hasMore: boolean;
  totalMatched: number;
  revision?: number;
};

export type ReorderSelectedRequset = {
  selectedId: string;
  targetId: string;
  filterQuery?: string;
};
