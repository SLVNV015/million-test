import type {
  ItemId,
  PaginatedResponse,
  ReorderSelectedRequset,
} from "../types";

export async function getAvailableItems(
  query: string,
  offset: number,
  limit: number = 20,
): Promise<PaginatedResponse> {
  const params = new URLSearchParams({
    query,
    offset: String(offset),
    limit: String(limit),
  });

  const res = await fetch("/api/items/available?" + params.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch items: ${res.statusText}`);
  }
  return res.json();
}

export async function getSelectedItems(
  query: string,
  offset: number,
  limit: number = 20,
): Promise<PaginatedResponse> {
  const params = new URLSearchParams({
    query,
    offset: String(offset),
    limit: String(limit),
  });

  const res = await fetch("/api/items/selected?" + params.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch items: ${res.statusText}`);
  }
  return res.json();
}

export async function AddItem(id: ItemId) {
  const res = await fetch("/api/items", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => {});
    const msg = data?.message || "Failed to add item";
    throw new Error(msg);
  }
  return res.json();
}

export async function selectItem(id: ItemId) {
  const res = await fetch(`/api/items/select`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => {});
    const msg = data?.message || "Failed to select item";
    throw new Error(msg);
  }
  return res.json();
}

export async function unselectItem(id: ItemId) {
  const res = await fetch(`/api/items/unselect`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => {});
    const msg = data?.message || "Failed to unselect item";
    throw new Error(msg);
  }
  return res.json();
}

export async function reorderSelected(dto: ReorderSelectedRequset) {
  const res = await fetch(`/api/items/reorder`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(dto),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => {});
    const msg = data?.message || "Failed to reorder items";
    throw new Error(msg);
  }
  return res.json();
}
