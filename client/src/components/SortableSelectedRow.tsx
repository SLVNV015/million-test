import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Item } from "../types";

type Props = {
  item: Item;
  onUnselect: (id: string) => void;
};

export function SortableSelectedRow({ item, onUnselect }: Props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`row ${isDragging ? "dragging" : ""}`}
    >
      <button
        className="icon-btn"
        onClick={() => onUnselect(item.id)}
        title="Убрать из выбранных"
      >
        ←
      </button>

      <span className="row-id">{item.id}</span>

      <button
        className="drag-handle"
        {...attributes}
        {...listeners}
        title="Перетащить"
      >
        ≡
      </button>
    </div>
  );
}
