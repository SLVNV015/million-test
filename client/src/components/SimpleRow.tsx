import type { Item } from "../types";

type Props = {
  item: Item;
  actionLabel: string;
  onAction: (id: string) => void;
};

export function SimpleRow({ item, actionLabel, onAction }: Props) {
  return (
    <div className="row">
      <span className="row-id">{item.id}</span>
      <button className="icon-btn" onClick={() => onAction(item.id)}>
        {actionLabel}
      </button>
    </div>
  );
}
