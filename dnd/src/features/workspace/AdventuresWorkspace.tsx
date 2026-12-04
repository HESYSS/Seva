"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Adventure } from "../battle/domain/adventure";
import { responseData } from "../battle/client/http";
import { LibraryCatalog } from "./LibraryCatalog";
import { AdventureMaps } from "./AdventureMaps";
import { battleHref } from "./routes";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";
import { useStoredString } from "./browserState";
import { useSettings, useSettingsScope } from "./SettingsProvider";

export function ContinueButton({ adventureId }: { adventureId?: string }) {
  const rawSelection = useStoredString("battle-selection"), rememberedMap = useStoredString(`battle-map:${adventureId ?? ""}`);
  let href = "";
  try {
    const selection = JSON.parse(rawSelection || "{}");
    const mapId = adventureId ? rememberedMap : selection.mapId;
    const id = adventureId ?? selection.adventureId;
    if (/^[0-9a-f-]{36}$/i.test(id ?? "") && /^[0-9a-f-]{36}$/i.test(mapId ?? "")) href = battleHref(id, mapId);
  } catch { /* No saved choice. */ }
  return href ? <Link className="secondary-button" href={href}>Продолжить бой →</Link> : null;
}
export function AdventuresWorkspace({ adventureId }: { adventureId?: string }) {
  const [adventures, setAdventures] = useState<Adventure[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [query, setQuery] = useState(""), [archived, setArchived] = useState(false), [create, setCreate] = useState(false), [name, setName] = useState(""), [busy, setBusy] = useState(false), [createError, setCreateError] = useState(""), [tab, setTab] = useState<"maps" | "library">("maps");
  useEffect(() => { let cancelled = false; fetch("/api/adventures").then(responseData<Adventure[]>).then(items => { if (!cancelled) setAdventures(items); }).catch(() => { if (!cancelled) setError("Приключения недоступны. Проверьте подключение к базе."); }).finally(() => { if (!cancelled) setLoading(false); }); return () => { cancelled = true; }; }, []);
  const selected = adventures.find(item => item.id === adventureId);
  const { openSettings } = useSettings();
  useSettingsScope({ adventure: selected, onAdventureSaved: saved => setAdventures(items => items.map(item => item.id === saved.id ? saved : item)), onRestored: saved => setAdventures(items => [...items, saved]) });
  const visible = adventures.filter(item => item.archived === archived && item.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  if (loading) return <p role="status" className="empty-state">Загрузка приключений…</p>;
  if (error) return <p role="alert" className="error-message">{error}</p>;
  if (adventureId && !selected) return <div className="empty-state"><h1>Приключение не найдено</h1><Link className="secondary-button" href="/adventures">К списку приключений</Link></div>;
  return <>
    {selected ? <><Link className="breadcrumb" href="/adventures"><Icon name="back" />Все приключения</Link><div className="page-heading"><div><p className="eyebrow">{selected.archived ? "Архив приключений" : "Подготовка к игре"}</p><h1>{selected.name}</h1></div><div className="toolbar-actions"><ContinueButton adventureId={selected.id} /><button className="secondary-button" onClick={() => openSettings({ initialTab: "adventure" })}><Icon name="settings" />Настройки приключения</button></div></div>
      <div className="section-navigation"><button aria-pressed={tab === "maps"} onClick={() => setTab("maps")}><Icon name="map" />Карты</button><button aria-pressed={tab === "library"} onClick={() => setTab("library")}><Icon name="hero" />Герои и существа</button></div>
      {tab === "maps" ? <AdventureMaps adventureId={selected.id} /> : <><p className="muted mb-6">Записи этого приключения независимы от общей библиотеки. <Link className="text-button" href="/library">Добавить из общей библиотеки →</Link></p><LibraryCatalog key={selected.id} adventureId={selected.id} /></>}
    </> : <><div className="page-heading"><div><p className="eyebrow">Ваши истории</p><h1>Приключения</h1><p className="muted">Подготовьте следующую сцену или вернитесь к прерванному бою.</p></div><div className="toolbar-actions"><ContinueButton /><button className="primary-button" onClick={() => setCreate(true)}><Icon name="plus" />Создать приключение</button></div></div>
      <div className="search-row"><label className="search-field"><span className="sr-only">Поиск приключений</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Название приключения…" /></label><label className="check-label"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} />Архив приключений</label></div>
      {!visible.length ? <div className="empty-state"><Icon name="adventures" /><h2>{archived ? "Архив пуст" : "Пора начать историю"}</h2><p>Создайте приключение, добавьте карты и соберите группу.</p></div> : <div className="adventure-grid">{visible.map(item => <article key={item.id} className="adventure-card"><div className="adventure-card-emblem"><Icon name="adventures" /></div><p className="eyebrow">{item.archived ? "Архив" : "Приключение"}</p><h2>{item.name}</h2><Link className="secondary-button" href={`/adventures?adventure=${item.id}`}>Открыть приключение →</Link></article>)}</div>}
    </>}
    {create && <Dialog title="Новое приключение" onClose={() => { if (!busy) setCreate(false); }}><form className="stack" onSubmit={async event => { event.preventDefault(); setBusy(true); setCreateError(""); try { const created = await fetch("/api/adventures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }).then(responseData<Adventure>); setAdventures(items => [...items, created]); setCreate(false); setName(""); } catch (reason) { setCreateError(reason instanceof Error ? reason.message : "Ошибка создания"); } finally { setBusy(false); } }}><label>Название приключения<input value={name} onChange={event => setName(event.target.value)} required maxLength={150} autoFocus /></label>{createError && <p role="alert" className="error-message">{createError}</p>}<button className="primary-button" disabled={busy}>Создать</button></form></Dialog>}
  </>;
}
