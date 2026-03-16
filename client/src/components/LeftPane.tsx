import type { Item } from "../types";
import { Pane } from "./Pane";
import { SimpleRow } from "./SimpleRow";

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  newId: string;
  onNewIdChange: (value: string) => void;
  onAddItem: () => void;
  adding: boolean;
  items: Item[];
  loading: boolean;
  error: string;
  hasMore: boolean;
  infiniteEnabled: boolean;
  listRef: React.RefObject<HTMLDivElement | null>;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  onSelect: (id: string) => void;
};

export function LeftPane(props: Props) {
  return (
    <Pane
      title="Доступные элементы"
      query={props.query}
      onQueryChange={props.onQueryChange}
      topSlot={
        <div className="add-row">
          <input
            value={props.newId}
            onChange={(e) => props.onNewIdChange(e.target.value)}
            placeholder="Новый ID"
          />
          <button onClick={props.onAddItem} disabled={props.adding}>
            {props.adding ? "..." : "Добавить"}
          </button>
        </div>
      }
    >
      <div ref={props.listRef} className="list" onScroll={props.onScroll}>
        {props.error && <div className="error-state">{props.error}</div>}

        {props.items &&
          props.items?.length === 0 &&
          !props.loading &&
          !props.error && <div className="empty-state">Ничего не найдено</div>}

        {props.items?.map((item) => (
          <SimpleRow
            key={item.id}
            item={item}
            actionLabel="→"
            onAction={props.onSelect}
          />
        ))}

        <div ref={props.sentinelRef} className="sentinel" />

        {props.loading && <div className="list-status">Загрузка...</div>}

        {!props.infiniteEnabled && props.hasMore && props.items.length > 0 && (
          <div className="list-status">Прокрути список вниз для догрузки</div>
        )}

        {!props.hasMore && props.items.length > 0 && !props.loading && (
          <div className="list-status">Конец списка</div>
        )}
      </div>
    </Pane>
  );
}
