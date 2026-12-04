"use client";
import { useState } from "react";
import type { Adventure } from "../domain/adventure";

export function AdventureControls({ adventures, selectedId, busy, onSelect, onCreate, onUpdate }: {
  adventures: Adventure[]; selectedId: string; busy: boolean;
  onSelect: (id: string) => void; onCreate: (name: string) => Promise<void>;
  onUpdate: (adventure: Adventure) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const selected = adventures.find(item => item.id === selectedId);
  const input = "mt-1 w-full rounded bg-neutral-800 p-2";
  return <section aria-label="Приключения" className="space-y-2 border-t border-neutral-700 pt-3 text-sm">
    <label className="block">Приключение<select className={input} value={selectedId} disabled={busy} onChange={event => onSelect(event.target.value)}>
      <option value="" disabled>Выберите приключение</option>
      {adventures.filter(item => !item.archived || item.id === selectedId).map(item => <option value={item.id} key={item.id}>{item.name}{item.archived ? " (архив)" : ""}</option>)}
    </select></label>
    <details><summary className="cursor-pointer py-1">Управление приключениями</summary>
      <form className="mt-2 space-y-2" onSubmit={async event => { event.preventDefault(); await onCreate(name); setName(""); }}>
        <label className="block">Название приключения<input className={input} value={name} onChange={event => setName(event.target.value)} maxLength={150} required /></label>
        <button disabled={busy || !name.trim()} className="w-full rounded bg-neutral-700 p-2 disabled:opacity-50">Создать приключение</button>
        {selected && <button type="button" disabled={busy || !name.trim()} className="w-full rounded bg-neutral-700 p-2 disabled:opacity-50" onClick={() => void onUpdate({ ...selected, name })}>Переименовать текущее</button>}
      </form>
      {selected && <button disabled={busy} className="mt-2 w-full rounded border border-neutral-600 p-2" onClick={() => void onUpdate({ ...selected, archived: !selected.archived })}>{selected.archived ? "Вернуть из архива" : "Архивировать приключение"}</button>}
      {!!adventures.filter(item => item.archived && item.id !== selectedId).length && <label className="mt-2 block">Архив<select className={input} value="" disabled={busy} onChange={event => onSelect(event.target.value)}><option value="">Открыть архивное…</option>{adventures.filter(item => item.archived && item.id !== selectedId).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    </details>
  </section>;
}
