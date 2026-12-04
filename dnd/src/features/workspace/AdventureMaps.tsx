"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { BattleMapRecord } from "../battle/domain/scene";
import { responseData } from "../battle/client/http";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";
import { MapSettingsForm } from "./ManagementForms";
export const battleHref = (adventureId: string, mapId: string) => `/adventures/${adventureId}/maps/${mapId}`;
export function AdventureMaps({ adventureId }: { adventureId: string }) {
  const [maps, setMaps] = useState<BattleMapRecord[]>([]), [loading, setLoading] = useState(true), [query, setQuery] = useState(""), [archived, setArchived] = useState(false);
  const [upload, setUpload] = useState(false), [editing, setEditing] = useState<BattleMapRecord | null>(null), [name, setName] = useState(""), [file, setFile] = useState<File | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => { let cancelled = false; fetch(`/api/maps?adventureId=${adventureId}`).then(responseData<BattleMapRecord[]>).then(items => { if (!cancelled) setMaps(items); }).catch(() => { if (!cancelled) setError("Не удалось загрузить карты"); }).finally(() => { if (!cancelled) setLoading(false); }); return () => { cancelled = true; }; }, [adventureId]);
  async function move(id: string, offset: number) {
    const ids = maps.map(map => map.id), at = ids.indexOf(id), next = at + offset;
    if (busy || next < 0 || next >= ids.length) return;
    [ids[at], ids[next]] = [ids[next], ids[at]]; setBusy(true); setError("");
    try { setMaps(await fetch("/api/maps", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adventureId, ids }) }).then(responseData<BattleMapRecord[]>)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка порядка карт"); } finally { setBusy(false); }
  }
  const visible = maps.filter(map => Boolean(map.archived) === archived && map.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return <section aria-label="Карты приключения"><div className="catalog-toolbar"><div><h2 className="section-title">Карты приключения</h2><p className="muted">У каждой карты — своя расстановка и сохранённый бой.</p></div><button className="primary-button" onClick={() => setUpload(true)}><Icon name="plus" />Загрузить карту</button></div>
    <div className="search-row"><label className="search-field"><span className="sr-only">Поиск карт</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Название карты…" /></label><label className="check-label"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} />Архив карт</label></div>
    {error && <p role="alert" className="error-message">{error}</p>}{loading ? <p role="status" className="empty-state">Загрузка карт…</p> : !visible.length ? <div className="empty-state"><Icon name="map" /><h2>{query ? "Карты не найдены" : archived ? "Архив пуст" : "Здесь начнётся приключение"}</h2><p>Загрузите карту и подготовьте сцену для следующей встречи.</p></div> : <div className="map-grid">{visible.map(map => <article key={map.id} className="map-card"><Link className="map-cover" aria-label={`Открыть карту: ${map.name}`} href={battleHref(adventureId, map.id)} style={{ backgroundImage: `url(/api/maps/${map.id}/image)` }} /><div className="map-card-body"><h3>{map.name}</h3><div className="map-card-actions"><Link className="primary-button" href={battleHref(adventureId, map.id)}>Открыть сцену →</Link><button className="icon-button" aria-label={`Настройки карты: ${map.name}`} onClick={() => setEditing(map)}><Icon name="settings" /></button><button className="icon-button" aria-label={`Выше: ${map.name}`} disabled={busy || !!query || maps[0]?.id === map.id} onClick={() => void move(map.id, -1)}>↑</button><button className="icon-button" aria-label={`Ниже: ${map.name}`} disabled={busy || !!query || maps.at(-1)?.id === map.id} onClick={() => void move(map.id, 1)}>↓</button></div></div></article>)}</div>}
    {editing && <Dialog title="Настройки карты" onClose={() => setEditing(null)}><MapSettingsForm key={editing.id} map={editing} adventureId={adventureId} onSaved={saved => { setMaps(items => items.map(map => map.id === saved.id ? saved : map)); setEditing(null); }} /></Dialog>}
    {upload && <Dialog title="Загрузить карту" onClose={() => { if (!busy) setUpload(false); }}><form className="stack" onSubmit={async event => { event.preventDefault(); if (!file) return; setBusy(true); setError(""); try {
      const form = new FormData(); form.set("name", name); form.set("image", file); form.set("adventureId", adventureId);
      const created = await fetch("/api/maps", { method: "POST", body: form }).then(responseData<BattleMapRecord>); setMaps(items => [...items, created]); setUpload(false); setName(""); setFile(null);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка загрузки"); } finally { setBusy(false); } }}><label>Название карты<input value={name} onChange={event => setName(event.target.value)} required maxLength={150} autoFocus /></label><label>Изображение карты<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} required /></label><p className="muted">Неподвижный JPEG, PNG или WebP до 10 МБ.</p>{error && <p role="alert" className="error-message">{error}</p>}<button className="primary-button" disabled={busy || !file}>{busy ? "Загрузка…" : "Добавить карту"}</button></form></Dialog>}
  </section>;
}
