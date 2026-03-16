import "./App.css";
import { arrayMove } from "@dnd-kit/sortable";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AddItem,
  getAvailableItems,
  getSelectedItems,
  reorderSelected,
  selectItem,
  unselectItem,
} from "./api/api";
import { LeftPane } from "./components/LeftPane";
import type { Item } from "./types";
import { useDebouncedValue } from "./hooks/useDebounedValues";
import type { DragEndEvent } from "@dnd-kit/core/dist/types";
import { RightPane } from "./components/RightPane";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 400;

export default function App() {
  const [leftQuery, setLeftQuery] = useState("");
  const [rightQuery, setRightQuery] = useState("");
  const [newId, setNewId] = useState("");

  const debouncedLeftQuery = useDebouncedValue(leftQuery, SEARCH_DEBOUNCE_MS);
  const debouncedRightQuery = useDebouncedValue(rightQuery, SEARCH_DEBOUNCE_MS);

  const [leftItems, setLeftItems] = useState<Item[]>([]);
  const [rightItems, setRightItems] = useState<Item[]>([]);

  const [leftOffset, setLeftOffset] = useState(0);
  const [rightOffset, setRightOffset] = useState(0);

  const [leftHasMore, setLeftHasMore] = useState(false);
  const [rightHasMore, setRightHasMore] = useState(false);

  const [loadingLeft, setLoadingLeft] = useState(false);
  const [loadingRight, setLoadingRight] = useState(false);

  const [leftError, setLeftError] = useState("");
  const [rightError, setRightError] = useState("");

  const [adding, setAdding] = useState(false);
  const [reordering, setReordering] = useState(false);

  const [leftInfiniteEnabled, setLeftInfiniteEnabled] = useState(false);
  const [rightInfiniteEnabled, setRightInfiniteEnabled] = useState(false);

  const leftListRef = useRef<HTMLDivElement | null>(null);
  const rightListRef = useRef<HTMLDivElement | null>(null);
  const leftSentinelRef = useRef<HTMLDivElement | null>(null);
  const rightSentinelRef = useRef<HTMLDivElement | null>(null);

  const leftRequestIdRef = useRef(0);
  const rightRequestIdRef = useRef(0);

  const loadingLeftRef = useRef(false);
  const loadingRightRef = useRef(false);

  const rightLoadedIds = useMemo(
    () => rightItems.map((item) => item.id),
    [rightItems],
  );

  function cancelLeftRequests() {
    leftRequestIdRef.current += 1;
    loadingLeftRef.current = false;
    setLoadingLeft(false);
  }

  function cancelRightRequests() {
    rightRequestIdRef.current += 1;
    loadingRightRef.current = false;
    setLoadingRight(false);
  }

  async function loadLeftPage(params: {
    query: string;
    offset: number;
    reset: boolean;
  }) {
    const { query, offset, reset } = params;

    if (loadingLeftRef.current && !reset) return;

    const requestId = ++leftRequestIdRef.current;
    loadingLeftRef.current = true;
    setLoadingLeft(true);

    if (reset) setLeftError("");

    try {
      const data = await getAvailableItems(query, offset, PAGE_SIZE);

      if (requestId !== leftRequestIdRef.current) return;

      setLeftItems((prev) => (reset ? data.items : [...prev, ...data.items]));
      setLeftOffset(data.nextOffset);
      setLeftHasMore(Boolean(data.hasMore));
    } catch (err) {
      if (requestId !== leftRequestIdRef.current) return;
      setLeftError((err as Error).message || "Ошибка загрузки");
      setLeftHasMore(false);
    } finally {
      if (requestId === leftRequestIdRef.current) {
        loadingLeftRef.current = false;
        setLoadingLeft(false);
      }
    }
  }

  async function loadRightPage(params: {
    query: string;
    offset: number;
    reset: boolean;
  }) {
    const { query, offset, reset } = params;

    if (loadingRightRef.current && !reset) return;

    const requestId = ++rightRequestIdRef.current;
    loadingRightRef.current = true;
    setLoadingRight(true);

    if (reset) setRightError("");

    try {
      const data = await getSelectedItems(query, offset, PAGE_SIZE);

      if (requestId !== rightRequestIdRef.current) return;

      setRightItems((prev) => (reset ? data.items : [...prev, ...data.items]));
      setRightOffset(data.nextOffset);
      setRightHasMore(Boolean(data.hasMore));
    } catch (err) {
      if (requestId !== rightRequestIdRef.current) return;
      setRightError((err as Error).message || "Ошибка загрузки");
      setRightHasMore(false);
    } finally {
      if (requestId === rightRequestIdRef.current) {
        loadingRightRef.current = false;
        setLoadingRight(false);
      }
    }
  }

  async function refreshBoth() {
    cancelLeftRequests();
    cancelRightRequests();

    setLeftItems([]);
    setRightItems([]);
    setLeftOffset(0);
    setRightOffset(0);
    setLeftHasMore(false);
    setRightHasMore(false);
    setLeftError("");
    setRightError("");

    await Promise.all([
      loadLeftPage({
        query: debouncedLeftQuery,
        offset: 0,
        reset: true,
      }),
      loadRightPage({
        query: debouncedRightQuery,
        offset: 0,
        reset: true,
      }),
    ]);
  }

  useEffect(() => {
    cancelLeftRequests();
    setLeftItems([]);
    setLeftOffset(0);
    setLeftHasMore(false);
    setLeftError("");
    setLeftInfiniteEnabled(false);

    void loadLeftPage({
      query: debouncedLeftQuery,
      offset: 0,
      reset: true,
    });
  }, [debouncedLeftQuery]);

  useEffect(() => {
    cancelRightRequests();
    setRightItems([]);
    setRightOffset(0);
    setRightHasMore(false);
    setRightError("");
    setRightInfiniteEnabled(false);

    void loadRightPage({
      query: debouncedRightQuery,
      offset: 0,
      reset: true,
    });
  }, [debouncedRightQuery]);

  useEffect(() => {
    const root = leftListRef.current;
    const target = leftSentinelRef.current;

    if (!root || !target) return;
    if (!leftInfiniteEnabled) return;
    if (!leftHasMore) return;
    if (loadingLeftRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (!first?.isIntersecting) return;
        if (loadingLeftRef.current) return;

        void loadLeftPage({
          query: debouncedLeftQuery,
          offset: leftOffset,
          reset: false,
        });
      },
      {
        root,
        rootMargin: "100px",
        threshold: 0,
      },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [debouncedLeftQuery, leftOffset, leftHasMore, leftInfiniteEnabled]);

  useEffect(() => {
    const root = rightListRef.current;
    const target = rightSentinelRef.current;

    if (!root || !target) return;
    if (!rightInfiniteEnabled) return;
    if (!rightHasMore) return;
    if (loadingRightRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (!first?.isIntersecting) return;
        if (loadingRightRef.current) return;

        void loadRightPage({
          query: debouncedRightQuery,
          offset: rightOffset,
          reset: false,
        });
      },
      {
        root,
        rootMargin: "100px",
        threshold: 0,
      },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [debouncedRightQuery, rightOffset, rightHasMore, rightInfiniteEnabled]);

  function handleLeftScroll() {
    if (leftInfiniteEnabled) return;
    const el = leftListRef.current;
    if (!el) return;

    if (el.scrollTop > 0) {
      setLeftInfiniteEnabled(true);
    }
  }

  function handleRightScroll() {
    if (rightInfiniteEnabled) return;
    const el = rightListRef.current;
    if (!el) return;

    if (el.scrollTop > 0) {
      setRightInfiniteEnabled(true);
    }
  }

  async function handleAddItem() {
    const id = newId.trim();
    if (!id || adding) return;

    try {
      setAdding(true);
      await AddItem(id);
      setNewId("");
      await refreshBoth();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setAdding(false);
    }
  }

  async function handleSelect(id: string) {
    try {
      await selectItem(id);
      await refreshBoth();
    } catch (err) {
      alert((err as Error).message);
    }
  }

  async function handleUnselect(id: string) {
    try {
      await unselectItem(id);
      await refreshBoth();
    } catch (err) {
      alert((err as Error).message);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over) return;
    if (active.id === over.id) return;
    if (reordering) return;

    const sourceId = String(active.id);
    const targetId = String(over.id);

    const oldIndex = rightLoadedIds.indexOf(sourceId);
    const newIndex = rightLoadedIds.indexOf(targetId);

    if (oldIndex === -1 || newIndex === -1) return;

    setRightItems((prev) => arrayMove(prev, oldIndex, newIndex));

    try {
      setReordering(true);
      await reorderSelected({
        selectedId: sourceId,
        targetId,
        filterQuery: debouncedRightQuery,
      });
      await refreshBoth();
    } catch (err) {
      await refreshBoth();
      alert((err as Error).message);
    } finally {
      setReordering(false);
    }
  }

  return (
    <div className="app">
      <h1>Million List App</h1>

      <div className="panes">
        <LeftPane
          query={leftQuery}
          onQueryChange={setLeftQuery}
          newId={newId}
          onNewIdChange={setNewId}
          onAddItem={handleAddItem}
          adding={adding}
          items={leftItems}
          loading={loadingLeft}
          error={leftError}
          hasMore={leftHasMore}
          infiniteEnabled={leftInfiniteEnabled}
          listRef={leftListRef}
          sentinelRef={leftSentinelRef}
          onScroll={handleLeftScroll}
          onSelect={handleSelect}
        />

        <RightPane
          query={rightQuery}
          onQueryChange={setRightQuery}
          items={rightItems}
          loading={loadingRight}
          error={rightError}
          hasMore={rightHasMore}
          infiniteEnabled={rightInfiniteEnabled}
          reordering={reordering}
          listRef={rightListRef}
          sentinelRef={rightSentinelRef}
          onScroll={handleRightScroll}
          onUnselect={handleUnselect}
          onDragEnd={handleDragEnd}
        />
      </div>
    </div>
  );
}
