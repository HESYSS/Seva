"use client";
import { useState } from "react";
import type { BattleMapRecord } from "../domain/scene";
import type { LibraryEntry } from "../domain/library";
import type { TokenKind } from "../domain/types";
import { Icon } from "../../workspace/Icon";
import { useSettings } from "../../workspace/SettingsProvider";
import { battleHref } from "../../workspace/AdventureMaps";
export type BattleTab = "heroes" | "monsters" | "maps";
export function BattleTools({ active, onTab, entries, maps, mapId, adventureId, adventureName, onAdd, onGroup, onShape, hp, onHp, initiative, onInitiative, onNavigate, onSave, dirty, error, busy }: {
  active: BattleTab | null; onTab: (tab: BattleTab | null) => void; entries: LibraryEntry[]; maps: BattleMapRecord[]; mapId: string; adventureId: string; adventureName?: string;
  onAdd: (entry: LibraryEntry) => void; onGroup: (entries: LibraryEntry[]) => void; onShape: (kind: TokenKind) => void;
  hp: string; onHp: (value: string) => void; initiative: string; onInitiative: (value: string) => void; onNavigate: (href: string) => void; onSave: () => void; dirty: boolean; error: string; busy: boolean;
}) {
  const { openSettings } = useSettings(), [query, setQuery] = useState("");
  const labels = { heroes: "Герои", monsters: "Монстры", maps: "Карты" };
  const fields = <div className="quick-fields"><label>Инициатива героя и фигур<input type="number" value={initiative} onChange={event => onInitiative(event.target.value)} /></label><label>HP героя и фигур<input value={hp} onChange={event => onHp(event.target.value)} /></label></div>;
  const entryButton = (entry: LibraryEntry) => <button key={entry.id} className="battle-entry" onClick={() => onAdd(entry)}><span aria-hidden="true" style={{ backgroundColor: entry.color, backgroundImage: entry.image ? `url("${entry.image}")${entry.kind === "monster" ? ", url(/monster-fallback.svg)" : ""}` : entry.kind === "monster" ? "url(/monster-fallback.svg)" : undefined }}>{!entry.image && entry.kind === "hero" && <Icon name="hero" />}</span><span>{entry.name}</span><b aria-hidden="true">+</b></button>;
  return <>
    <nav className="battle-tool-rail" aria-label="Инструменты сцены"><button aria-label="К приключению" title="К приключению" onClick={() => onNavigate(`/adventures?adventure=${adventureId}`)}><Icon name="back" /></button><div className="rail-separator" />
      {(["heroes", "monsters", "maps"] as const).map(tab => <button key={tab} aria-label={labels[tab]} title={labels[tab]} data-tooltip={labels[tab]} aria-pressed={active === tab} onClick={() => onTab(active === tab ? null : tab)}><Icon name={tab === "heroes" ? "hero" : tab === "monsters" ? "monster" : "map"} /></button>)}
      <button aria-label="Настройки" title="Настройки" data-tooltip="Настройки" onClick={() => openSettings()}><Icon name="settings" /></button>
    </nav>
    {active && <aside className="battle-tool-panel" aria-label={labels[active]}><header><div><small>{adventureName ?? "Приключение"}</small><h2>{labels[active]}</h2></div><button aria-label="Свернуть панель инструментов" className="icon-button" onClick={() => onTab(null)}>×</button></header>
      <div className="battle-tool-content">
        {active === "heroes" && <><p className="tool-description">Подготовленная группа приключения.</p><div className="battle-entry-list">{entries.filter(entry => entry.kind === "hero").map(entryButton)}</div>{!entries.some(entry => entry.kind === "hero") && <p className="tool-empty">Героев пока нет. Добавьте их на странице приключения.</p>}<button className="tool-primary" disabled={!entries.some(entry => entry.kind === "hero")} onClick={() => onGroup(entries)}>Добавить группу</button><details className="quick-figures"><summary>Быстрый жетон</summary>{fields}<button className="tool-secondary" onClick={() => onShape("hero")}>+ Герой</button></details></>}
        {active === "monsters" && <><label className="tool-search">Поиск существ<input type="search" value={query} placeholder="Имя существа…" onChange={event => setQuery(event.target.value)} /></label><div className="battle-entry-list">{entries.filter(entry => entry.kind === "monster" && entry.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(entryButton)}</div>{!entries.some(entry => entry.kind === "monster") && <p className="tool-empty">Добавьте существ из общей библиотеки на странице приключения.</p>}<details open className="quick-figures"><summary>Простые фигуры</summary>{fields}<div className="figure-buttons">{(["circle", "square", "rhombus"] as const).map((kind, index) => <button key={kind} onClick={() => onShape(kind)}>+ {["Круг", "Квадрат", "Ромб"][index]}</button>)}</div></details></>}
        {active === "maps" && <><p className="tool-description">При переходе текущий бой сохраняется.</p><div className="battle-entry-list">{maps.filter(map => !map.archived || map.id === mapId).map(map => <button key={map.id} className="battle-map-choice" aria-pressed={map.id === mapId} disabled={map.id === mapId || busy} onClick={() => onNavigate(battleHref(adventureId, map.id))}><span aria-hidden="true" style={{ backgroundImage: `url(/api/maps/${map.id}/image)` }} /><span>{map.name}</span></button>)}</div></>}
        {error && <p role="alert" className="tool-error">{error}</p>}
      </div>
      <footer><button aria-label="Сохранить бой" className="tool-secondary" disabled={busy} onClick={onSave}>Сохранить бой<span className={dirty ? "save-dirty" : "save-clean"} role="status" aria-label={dirty ? "Есть несохранённые изменения" : "Сохранено"}>●</span></button><button className="tool-link" onClick={() => onNavigate(`/adventures?adventure=${adventureId}`)}>Управление приключением →</button></footer>
    </aside>}
    {!active && error && <p role="alert" className="battle-error-banner">{error}</p>}
  </>;
}
