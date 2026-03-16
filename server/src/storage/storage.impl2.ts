import {
  PaginatedItems,
  Item,
  SelectItem,
  UnselectItem,
  ItemId,
  ReorderSelectedRequset,
} from "../types.js";
import { DigitDpContainsCounter } from "./digitCounter.js";
import { Storage } from "./storage.js";

/**
 * Запись кэша для результатов поиска по запросу
 */
type QueryCacheEntry = {
  revision: number;
  query: string;
  counter: DigitDpContainsCounter | null;
  matchedCustomAvailable: ItemId[];
  matchedSelectedCustomCount: number;
  matchedSelectedBaseCount: number;
  totalMatchedBaseAvailable: number;
  totalMatched: number;
};

/**
 * Реализация хранилища с динамической фильтрацией и кэшированием результатов поиска
 */
export class DynamicStorage implements Storage {
  private readonly _MAX_SIZE = 1_000_000;
  private readonly _customIds: Set<ItemId>;
  private readonly _selectedSet: Set<ItemId>;
  private _selectedOrder: ItemId[];

  private _revision: number;
  private readonly _queryCache: Map<string, QueryCacheEntry>;
  private readonly _MAX_CACHE_SIZE = 10;

  constructor() {
    this._customIds = new Set();
    this._selectedSet = new Set();
    this._selectedOrder = [];

    this._revision = 0;
    this._queryCache = new Map();
  }

  /**
   * Получает доступные элементы с фильтрацией по запросу и пагинацией
   * @param query - поисковый запрос (только цифры)
   * @param offset - смещение от начала результатов
   * @param limit - максимальное количество элементов в результате
   * @returns объект с элементами, информацией о пагинации и ревизией
   */
  getAvailableItems(
    query: string,
    offset: number,
    limit: number,
  ): PaginatedItems {
    const q = this._normalizeQuery(query);
    const safeOffset = this._normalizeOffset(offset);
    const safeLimit = this._normalizeLimit(limit);

    const cache = this._getQueryCache(q);
    const totalMatched = cache.totalMatched;

    if (safeLimit === 0 || safeOffset >= totalMatched) {
      return {
        items: [],
        nextOffset: safeOffset,
        hasMore: false,
        totalMatched,
        revision: this._revision,
      };
    }

    const items: Item[] = [];
    let remaining = safeLimit;

    const baseTotal = cache.totalMatchedBaseAvailable;

    if (safeOffset < baseTotal && remaining > 0) {
      const from = safeOffset;
      const toExclusive = Math.min(baseTotal, safeOffset + remaining);

      for (let idx = from; idx < toExclusive; idx++) {
        const value =
          q === ""
            ? this._findKthAvailableBaseForEmptyQuery(idx)
            : this._findKthAvailableBaseByQuery(q, idx, cache);

        if (value !== null) {
          items.push(this._toItem(String(value)));
          remaining--;
        }
      }
    }

    if (remaining > 0) {
      const customOffset = Math.max(0, safeOffset - baseTotal);
      const customSlice = cache.matchedCustomAvailable.slice(
        customOffset,
        customOffset + remaining,
      );

      for (const id of customSlice) {
        items.push(this._toItem(id));
      }
    }

    const nextOffset = safeOffset + items.length;
    const hasMore = nextOffset < totalMatched;

    return {
      items,
      nextOffset,
      hasMore,
      totalMatched,
      revision: this._revision,
    };
  }

  /**
   * Получает выбранные элементы с фильтрацией по запросу и пагинацией
   * @param query - поисковый запрос (только цифры)
   * @param offset - смещение от начала результатов
   * @param limit - максимальное количество элементов в результате
   * @returns объект с элементами, информацией о пагинации и ревизией
   */
  getSelectedItems(
    query: string,
    offset: number,
    limit: number,
  ): PaginatedItems {
    const q = this._normalizeQuery(query);
    const safeOffset = this._normalizeOffset(offset);
    const safeLimit = this._normalizeLimit(limit);

    const matchedIds = this._selectedOrder.filter((id) =>
      this._matchesQuery(id, q),
    );
    const totalMatched = matchedIds.length;

    if (safeLimit === 0 || safeOffset >= totalMatched) {
      return {
        items: [],
        nextOffset: safeOffset,
        hasMore: false,
        totalMatched,
        revision: this._revision,
      };
    }

    const slice = matchedIds.slice(safeOffset, safeOffset + safeLimit);
    const items = slice.map((id) => this._toItem(id));

    const nextOffset = safeOffset + items.length;
    const hasMore = nextOffset < totalMatched;

    return {
      items,
      nextOffset,
      hasMore,
      totalMatched,
      revision: this._revision,
    };
  }

  /**
   * Добавляет новый пользовательский элемент в хранилище
   * @param id - идентификатор элемента (должен быть больше _MAX_SIZE)
   * @returns добавленный элемент
   * @throws если id не является безопасным целым числом или не больше _MAX_SIZE
   */
  addItem(id: string): Item {
    this._assertValidNumericId(id);

    const num = Number(id);
    if (!Number.isSafeInteger(num)) {
      throw new Error("id must be a safe integer");
    }

    if (num <= this._MAX_SIZE) {
      throw new Error(`custom id must be greater than ${this._MAX_SIZE}`);
    }

    const sizeBefore = this._customIds.size;
    this._customIds.add(id);

    if (this._customIds.size !== sizeBefore) {
      this._bumpRevision();
    }

    return this._toItem(id);
  }

  /**
   * Выбирает элемент (добавляет в набор выбранных)
   * @param id - идентификатор элемента
   * @returns объект с информацией о результате выбора
   * @throws если элемент не существует в хранилище
   */
  selectItem(id: string): SelectItem {
    this._assertKnownId(id);

    if (this._selectedSet.has(id)) {
      return {
        id,
        alreadySelected: true,
      };
    }

    this._selectedSet.add(id);
    this._selectedOrder.push(id);
    this._bumpRevision();

    return {
      id,
      alreadySelected: false,
    };
  }

  /**
   * Переставляет элементы в наборе выбранных
   * @param dto - объект с информацией о перестановке
   * @throws если элементы не существуют в хранилище
   */
  reorderSelected(dto: ReorderSelectedRequset): void {
    const { selectedId, filterQuery, targetId } = dto;
    // const filter = filterQuery
    //   ? this._normalizeQuery(filterQuery as string)
    //   : "";

    this._assertValidNumericId(selectedId);
    this._assertValidNumericId(targetId);

    if (
      !this._selectedSet.has(selectedId) ||
      !this._selectedSet.has(targetId)
    ) {
      throw new Error("selected id or target id not found");
    }

    const sourceIndex = this._selectedOrder.indexOf(selectedId);
    const targetIndex = this._selectedOrder.indexOf(targetId);

    this._selectedOrder[sourceIndex] = targetId;
    this._selectedOrder[targetIndex] = selectedId;
    this._bumpRevision();
  }

  /**
   * Отменяет выбор элемента (удаляет из набора выбранных)
   * @param id - идентификатор элемента
   * @returns объект с информацией о результате отмены выбора
   */
  unselectItem(id: string): UnselectItem {
    const existed = this._selectedSet.delete(id);

    if (existed) {
      this._selectedOrder = this._selectedOrder.filter((x) => x !== id);
      this._bumpRevision();
    }

    return {
      id,
      removed: existed,
    };
  }

  /**
   * Получает или создает запись кэша для заданного запроса
   * @param query - поисковый запрос
   * @returns запись кэша с информацией о совпадениях
   */
  private _getQueryCache(query: string): QueryCacheEntry {
    const cached = this._queryCache.get(query);
    if (cached && cached.revision === this._revision) {
      this._queryCache.delete(query);
      this._queryCache.set(query, cached);
      return cached;
    }

    const counter = query === "" ? null : new DigitDpContainsCounter(query);

    let matchedSelectedBaseCount = 0;
    let matchedSelectedCustomCount = 0;

    for (const id of this._selectedSet) {
      if (!this._matchesQuery(id, query)) continue;

      const baseNum = this._tryParseBaseId(id);
      if (baseNum !== null) {
        matchedSelectedBaseCount++;
      } else if (this._customIds.has(id)) {
        matchedSelectedCustomCount++;
      }
    }

    const matchedCustomAvailable: ItemId[] = [];
    for (const id of this._customIds) {
      if (this._selectedSet.has(id)) continue;
      if (!this._matchesQuery(id, query)) continue;
      matchedCustomAvailable.push(id);
    }

    const baseMatchedRaw =
      query === "" ? this._MAX_SIZE : counter!.countUpTo(this._MAX_SIZE);

    const totalMatchedBaseAvailable = baseMatchedRaw - matchedSelectedBaseCount;
    const totalMatched =
      totalMatchedBaseAvailable + matchedCustomAvailable.length;

    const entry: QueryCacheEntry = {
      revision: this._revision,
      query,
      counter,
      matchedCustomAvailable,
      matchedSelectedCustomCount,
      matchedSelectedBaseCount,
      totalMatchedBaseAvailable,
      totalMatched,
    };

    this._queryCache.set(query, entry);
    this._trimCache();

    return entry;
  }

  /**
   * Удаляет старые записи из кэша, если размер превышает максимум
   */
  private _trimCache(): void {
    while (this._queryCache.size > this._MAX_CACHE_SIZE) {
      const firstKey = this._queryCache.keys().next().value;
      if (firstKey === undefined) return;
      this._queryCache.delete(firstKey);
    }
  }

  /**
   * Увеличивает номер ревизии и очищает кэш при необходимости
   */
  private _bumpRevision(): void {
    this._revision++;
    if (this._queryCache.size > this._MAX_CACHE_SIZE / 2) {
      this._queryCache.clear();
    }
  }

  /**
   * Находит k-й доступный базовый элемент, соответствующий запросу
   * @param query - поисковый запрос
   * @param k - индекс элемента
   * @param cache - запись кэша с информацией о совпадениях
   * @returns значение элемента или null если не найден
   */
  private _findKthAvailableBaseByQuery(
    query: string,
    k: number,
    cache: QueryCacheEntry,
  ): number | null {
    const counter = cache.counter;
    if (!counter) return null;

    const total = cache.totalMatchedBaseAvailable;
    if (k < 0 || k >= total) return null;

    let left = 1;
    let right = this._MAX_SIZE;
    let answer: number | null = null;

    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      const matchedUpToMid = counter.countUpTo(mid);
      const selectedMatchedUpToMid = this._countSelectedBaseMatchingUpTo(
        mid,
        query,
      );
      const availableUpToMid = matchedUpToMid - selectedMatchedUpToMid;

      if (availableUpToMid >= k + 1) {
        answer = mid;
        right = mid - 1;
      } else {
        left = mid + 1;
      }
    }

    return answer;
  }

  /**
   * Находит k-й доступный базовый элемент для пустого запроса
   * @param k - индекс элемента
   * @returns значение элемента или null если не найден
   */
  private _findKthAvailableBaseForEmptyQuery(k: number): number | null {
    const total = this._MAX_SIZE - this._countSelectedBaseAll();
    if (k < 0 || k >= total) return null;

    let left = 1;
    let right = this._MAX_SIZE;
    let answer: number | null = null;

    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      const availableUpToMid = mid - this._countSelectedBaseUpTo(mid);

      if (availableUpToMid >= k + 1) {
        answer = mid;
        right = mid - 1;
      } else {
        left = mid + 1;
      }
    }

    return answer;
  }

  /**
   * Подсчитывает количество выбранных базовых элементов, соответствующих запросу, до значения n
   * @param n - верхний предел
   * @param query - поисковый запрос
   * @returns количество совпадений
   */
  private _countSelectedBaseMatchingUpTo(n: number, query: string): number {
    let count = 0;

    for (const id of this._selectedSet) {
      const num = this._tryParseBaseId(id);
      if (num === null || num > n) continue;
      if (!this._matchesQuery(id, query)) continue;
      count++;
    }

    return count;
  }

  /**
   * Подсчитывает количество выбранных базовых элементов до значения n
   * @param n - верхний предел
   * @returns количество элементов
   */
  private _countSelectedBaseUpTo(n: number): number {
    let count = 0;

    for (const id of this._selectedSet) {
      const num = this._tryParseBaseId(id);
      if (num !== null && num <= n) {
        count++;
      }
    }

    return count;
  }

  /**
   * Подсчитывает общее количество выбранных базовых элементов
   * @returns количество элементов
   */
  private _countSelectedBaseAll(): number {
    let count = 0;
    for (const id of this._selectedSet) {
      if (this._tryParseBaseId(id) !== null) {
        count++;
      }
    }
    return count;
  }

  /**
   * Проверяет, соответствует ли элемент поисковому запросу
   * @param id - идентификатор элемента
   * @param query - поисковый запрос
   * @returns true если элемент соответствует запросу
   */
  private _matchesQuery(id: string, query: string): boolean {
    if (query === "") return true;
    return id.includes(query);
  }

  /**
   * Пытается распарсить идентификатор как базовый элемент (число от 1 до _MAX_SIZE)
   * @param id - идентификатор
   * @returns число если это базовый элемент, иначе null
   */
  private _tryParseBaseId(id: string): number | null {
    if (!/^\d+$/.test(id)) return null;

    const num = Number(id);
    if (!Number.isSafeInteger(num)) return null;
    if (num < 1 || num > this._MAX_SIZE) return null;

    return num;
  }

  /**
   * Проверяет, существует ли элемент в хранилище
   * @param id - идентификатор элемента
   * @returns true если элемент существует
   */
  private _existsInStorage(id: string): boolean {
    return this._tryParseBaseId(id) !== null || this._customIds.has(id);
  }

  /**
   * Проверяет, что элемент существует в хранилище
   * @param id - идентификатор элемента
   * @throws если элемент не существует
   */
  private _assertKnownId(id: string): void {
    this._assertValidNumericId(id);

    if (!this._existsInStorage(id)) {
      throw new Error(`id "${id}" does not exist in storage`);
    }
  }

  /**
   * Проверяет, что идентификатор содержит только цифры и не имеет ведущих нулей
   * @param id - идентификатор
   * @throws если идентификатор невалиден
   */
  private _assertValidNumericId(id: string): void {
    if (!/^\d+$/.test(id)) {
      throw new Error("id must contain only digits");
    }

    if (id.length > 1 && id.startsWith("0")) {
      throw new Error("leading zeros are not allowed");
    }
  }

  /**
   * Нормализует поисковый запрос
   * @param query - поисковый запрос
   * @returns нормализованный запрос
   * @throws если запрос содержит не-цифровые символы
   */
  private _normalizeQuery(query: string): string {
    if (!/^\d*$/.test(query)) {
      throw new Error("query must contain only digits");
    }
    return query;
  }

  /**
   * Нормализует смещение для пагинации
   * @param offset - смещение
   * @returns безопасное смещение
   */
  private _normalizeOffset(offset: number): number {
    if (!Number.isFinite(offset) || offset < 0) return 0;
    return Math.floor(offset);
  }

  /**
   * Нормализует лимит для пагинации
   * @param limit - лимит
   * @returns безопасный лимит
   */
  private _normalizeLimit(limit: number): number {
    if (!Number.isFinite(limit) || limit < 0) return 0;
    return Math.floor(limit);
  }

  /**
   * Преобразует идентификатор в объект Item
   * @param id - идентификатор
   * @returns объект Item
   */
  private _toItem(id: string): Item {
    return { id };
  }
}
