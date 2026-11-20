import type { ReactNode } from "react";

export function Sidebar({ side, open, onToggle, children }: { side: "left" | "right"; open: boolean; onToggle: () => void; children: ReactNode }) {
  const label = side === "left" ? "панель токенов" : "инициативу";
  const arrow = side === "left" ? (open ? "←" : "→") : (open ? "→" : "←");
  return <aside className={`${open ? (side === "left" ? "w-64" : "w-60") : "w-12"} shrink-0 overflow-auto ${side === "left" ? "border-r" : "border-l"} border-neutral-700 bg-neutral-900 p-3`}>
    <button className="rounded border border-neutral-600 px-2 py-1 focus-visible:outline-2 focus-visible:outline-blue-400" aria-label={`${open ? "Скрыть" : "Показать"} ${label}`} onClick={onToggle}>{arrow}</button>
    {open && children}
  </aside>;
}
