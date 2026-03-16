import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { Item } from "../types";
import { Pane } from "./Pane";
import { SortableSelectedRow } from "./SortableSelectedRow";
type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  items: Item[];
  loading: boolean;
  error: string;
  hasMore: boolean;
  infiniteEnabled: boolean;
  reordering: boolean;
  listRef: React.RefObject<HTMLDivElement | null>;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  onUnselect: (id: string) => void;
  onDragEnd: (event: DragEndEvent) => void;
};
export function RightPane(props: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const ids = props.items.map((item) => item.id);
  return (
    <Pane
      title="Выбранные элементы"
      query={props.query}
      onQueryChange={props.onQueryChange}
    >
      {" "}
      <div ref={props.listRef} className="list" onScroll={props.onScroll}>
        {" "}
        {props.error && <div className="error-state">{props.error}</div>}{" "}
        {props.items.length === 0 && !props.loading && !props.error && (
          <div className="empty-state">Нет выбранных элементов</div>
        )}{" "}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={props.onDragEnd}
        >
          {" "}
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            {" "}
            {props.items.map((item) => (
              <SortableSelectedRow
                key={item.id}
                item={item}
                onUnselect={props.onUnselect}
              />
            ))}{" "}
          </SortableContext>{" "}
        </DndContext>{" "}
        <div ref={props.sentinelRef} className="sentinel" />{" "}
        {(props.loading || props.reordering) && (
          <div className="list-status">
            {" "}
            {props.reordering ? "Переставляю..." : "Загрузка..."}{" "}
          </div>
        )}{" "}
        {!props.infiniteEnabled && props.hasMore && props.items.length > 0 && (
          <div className="list-status">Прокрути список вниз для догрузки</div>
        )}{" "}
        {!props.hasMore && props.items.length > 0 && !props.loading && (
          <div className="list-status">Конец списка</div>
        )}{" "}
      </div>{" "}
    </Pane>
  );
}
