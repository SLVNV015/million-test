import type { ReactNode } from "react";

type Props = {
  title: string;
  query: string;
  onQueryChange: (value: string) => void;
  topSlot?: ReactNode;
  children: ReactNode;
};

export function Pane({
  title,
  query,
  onQueryChange,
  topSlot,
  children,
}: Props) {
  return (
    <section className="pane">
      <h2>{title}</h2>

      <input
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Фильтр по ID"
      />

      {topSlot}
      {children}
    </section>
  );
}
