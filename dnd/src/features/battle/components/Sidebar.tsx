import type { ReactNode } from "react";
import styles from "./BattleMap.module.css";

export function Sidebar({ side, open, onToggle, children, footer }: { side: "left" | "right"; open: boolean; onToggle: () => void; children: ReactNode; footer?: ReactNode }) {
  const label = side === "left" ? "библиотеку" : "панель боя";
  const tab = side === "left" ? "+" : "Ход";
  return <aside aria-label={side === "left" ? "Библиотека" : "Панель боя"} className={`${styles.overlayPanel} absolute z-20 flex flex-col rounded-xl border border-neutral-700 bg-neutral-950/95 text-neutral-100 ${side === "left" ? "left-3" : "right-3"} ${open ? `${styles.overlayPanelOpen} bottom-3 w-72 p-3` : "h-11 w-11 p-1"}`}>
    <button className={`shrink-0 rounded border border-neutral-600 focus-visible:outline-2 focus-visible:outline-blue-400 ${open ? "self-end px-2 py-1" : "h-full w-full text-xs"}`} aria-label={`${open ? "Скрыть" : "Показать"} ${label}`} aria-expanded={open} onClick={onToggle}>{open ? "×" : tab}</button>
    <div hidden={!open} className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    {open && footer && <div className="shrink-0 border-t border-neutral-700 pt-3">{footer}</div>}
  </aside>;
}
