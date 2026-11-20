import type { ReactNode } from "react";

export function Sidebar({ side, open, onToggle, children, footer }: { side: "left" | "right"; open: boolean; onToggle: () => void; children: ReactNode; footer?: ReactNode }) {
  const label = side === "left" ? "библиотеку" : "панель боя";
  const arrow = side === "left" ? (open ? "←" : "→") : (open ? "→" : "←");
  return <aside aria-label={side === "left" ? "Библиотека" : "Панель боя"} className={`absolute bottom-3 top-3 z-20 flex flex-col rounded-xl border border-neutral-700 bg-neutral-950/95 text-neutral-100 ${side === "left" ? "left-3" : "right-3"} ${open ? "w-72 p-3" : "w-11 p-1"}`}>
    <button className="shrink-0 self-start rounded border border-neutral-600 px-2 py-1 focus-visible:outline-2 focus-visible:outline-blue-400" aria-label={`${open ? "Скрыть" : "Показать"} ${label}`} aria-expanded={open} onClick={onToggle}>{arrow}</button>
    {open && <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>}
    {open && footer && <div className="shrink-0 border-t border-neutral-700 pt-3">{footer}</div>}
  </aside>;
}
