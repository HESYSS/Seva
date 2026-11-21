"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import type { JournalEntry } from "../domain/types";
import styles from "./BattleMap.module.css";

const labels: Record<JournalEntry["type"], string> = { damage: "Урон", healing: "Лечение", status: "Статус", turn: "Ход", round: "Раунд", note: "Событие" };

export function JournalPanel({ entries, onClose }: { entries: JournalEntry[]; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => { previous?.focus(); };
  }, []);

  function keyDown(event: KeyboardEvent) {
    if (event.key === "Escape") { event.preventDefault(); onClose(); }
    if (event.key === "Tab") { event.preventDefault(); closeRef.current?.focus(); }
  }

  return <div className={styles.journalBackdrop} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={styles.journalPanel} role="dialog" aria-modal="true" aria-labelledby="journal-title" onKeyDown={keyDown}>
      <header className="flex items-center justify-between gap-3 border-b border-neutral-700 pb-3"><h2 id="journal-title" className="text-lg font-semibold">Журнал боя</h2>
        <button ref={closeRef} className="rounded border border-neutral-600 px-3 py-1 focus-visible:outline-2 focus-visible:outline-blue-400" onClick={onClose} aria-label="Закрыть журнал">×</button></header>
      {entries.length ? <ol className="mt-3 space-y-2">{[...entries].reverse().map(entry => <li key={entry.id} className="rounded border border-neutral-700 bg-neutral-900 p-3">
        <p className="text-xs text-neutral-400">Раунд {entry.round} · {new Date(entry.at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })} · {labels[entry.type]}</p>
        <p className="mt-1 text-sm">{entry.text}</p>
      </li>)}</ol> : <p className="mt-4 text-sm text-neutral-400">Событий пока нет.</p>}
    </section>
  </div>;
}
