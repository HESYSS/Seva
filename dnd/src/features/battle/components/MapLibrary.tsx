"use client";
import { useState } from "react";
import type { BattleMapRecord } from "../domain/scene";

export function MapLibrary({ maps, selectedId, busy, onSelect, onUpdate, onReorder }: {
  maps: BattleMapRecord[]; selectedId?: string; busy: boolean;
  onSelect: (id: string) => void; onUpdate: (map: BattleMapRecord) => Promise<void>; onReorder: (ids: string[]) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const visible = maps.filter(map => Boolean(map.archived) === archived && map.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  function move(id: string, offset: number) {
    const ids = maps.map(map => map.id), index = ids.indexOf(id), next = index + offset;
    if (next < 0 || next >= ids.length) return;
    [ids[index], ids[next]] = [ids[next], ids[index]];
    void onReorder(ids);
  }
  return <div className="space-y-2">
    <label className="block">Поиск карт<input className="mt-1 w-full rounded bg-neutral-800 p-2" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <label className="flex items-center gap-2"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} />Архив карт</label>
    {!visible.length && <p className="text-neutral-400">{query ? "Карты не найдены." : archived ? "Архив пуст." : "Добавьте первую карту приключения."}</p>}
    {visible.map(map => <article key={map.id} className={`rounded border p-2 ${selectedId === map.id ? "border-blue-400" : "border-neutral-600"}`}>
      <button disabled={busy} className="flex w-full items-center gap-2 text-left disabled:opacity-50" aria-pressed={selectedId === map.id} onClick={() => onSelect(map.id)}>
        <span aria-hidden="true" className="h-12 w-16 shrink-0 rounded bg-neutral-800 bg-cover bg-center" style={{ backgroundImage: `url(/api/maps/${map.id}/image)` }} /><span className="min-w-0 break-words">{map.name}</span>
      </button>
      <details className="mt-2"><summary className="cursor-pointer text-xs text-neutral-300">Настройки карты</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          <button disabled={busy} className="rounded border border-neutral-600 px-2 py-1" onClick={() => { setEditing(map.id); setName(map.name); }}>Название</button>
          <button disabled={busy || maps[0]?.id === map.id || !!query} aria-label={`Выше: ${map.name}`} className="rounded border border-neutral-600 px-2 py-1 disabled:opacity-40" onClick={() => move(map.id, -1)}>↑</button>
          <button disabled={busy || maps.at(-1)?.id === map.id || !!query} aria-label={`Ниже: ${map.name}`} className="rounded border border-neutral-600 px-2 py-1 disabled:opacity-40" onClick={() => move(map.id, 1)}>↓</button>
          <button disabled={busy} className="rounded border border-neutral-600 px-2 py-1" onClick={() => void onUpdate({ ...map, archived: !map.archived })}>{map.archived ? "Восстановить" : "В архив"}</button>
        </div>
        {editing === map.id && <form className="mt-2 space-y-2" onSubmit={async event => { event.preventDefault(); await onUpdate({ ...map, name }); setEditing(null); }}><label>Новое название<input className="mt-1 w-full rounded bg-neutral-800 p-2" value={name} onChange={event => setName(event.target.value)} maxLength={150} required /></label><button disabled={busy} className="rounded bg-neutral-700 p-2">Сохранить название</button></form>}
      </details>
    </article>)}
  </div>;
}
