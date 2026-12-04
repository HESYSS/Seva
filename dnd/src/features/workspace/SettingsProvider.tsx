"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Adventure } from "../battle/domain/adventure";
import type { BattleMapRecord } from "../battle/domain/scene";
import { responseData } from "../battle/client/http";
import { AdventureBackup } from "../battle/components/AdventureBackup";
import { useStoredString, writeStoredString } from "./browserState";
import { AdventureSettingsForm, MapSettingsForm } from "./ManagementForms";
import { Dialog } from "./Dialog";
import Link from "next/link";
import { resolveGrid } from "../battle/domain/grid";
import { saveGridSettings } from "../battle/client/http";
import { battleHref } from "./routes";
type Preferences = { grid: boolean; hints: boolean };
export type SettingsScope = { adventure?: Adventure; map?: BattleMapRecord; initialTab?: "general" | "adventure" | "map" | "grid"; onConfigureGrid?: () => void;
  onAdventureSaved?: (adventure: Adventure) => void; onMapSaved?: (map: BattleMapRecord) => void; onRestored?: (adventure: Adventure) => void; beforeAction?: () => Promise<void> };
const Context = createContext<{ preferences: Preferences; updatePreferences: (value: Preferences) => void; openSettings: (scope?: SettingsScope) => void; registerScope: (scope: SettingsScope | null) => void } | null>(null);
export function useSettings() { const context = useContext(Context); if (!context) throw new Error("SettingsProvider отсутствует"); return context; }
export function useSettingsScope(scope: SettingsScope) {
  const { registerScope } = useSettings();
  useEffect(() => { registerScope(scope); return () => registerScope(null); }, [scope, registerScope]);
}
export function SettingsProvider({ children }: { children: ReactNode }) {
  const active = useRef<SettingsScope | null>(null), [modal, setModal] = useState<SettingsScope | null>(null);
  const raw = useStoredString("workspace-preferences"); let preferences: Preferences = { grid: true, hints: true };
  try { const saved = JSON.parse(raw || "{}"); preferences = { grid: saved.grid !== false, hints: saved.hints !== false }; } catch { /* Defaults. */ }
  const registerScope = useCallback((scope: SettingsScope | null) => { active.current = scope; }, []);
  const openSettings = useCallback((scope?: SettingsScope) => setModal({ ...active.current, ...scope }), []);
  const updatePreferences = useCallback((value: Preferences) => writeStoredString("workspace-preferences", JSON.stringify(value)), []);
  return <Context.Provider value={{ preferences, updatePreferences, openSettings, registerScope }}>{children}{modal && <SettingsModal scope={modal} onClose={() => setModal(null)} />}</Context.Provider>;
}
function SettingsModal({ scope, onClose }: { scope: SettingsScope; onClose: () => void }) {
  const { preferences, updatePreferences } = useSettings();
  const [tab, setTab] = useState(scope.initialTab ?? "general"), [adventure, setAdventure] = useState(scope.adventure), [map, setMap] = useState(scope.map);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [visibilityDraft, setVisibilityDraft] = useState<boolean | null>(null);
  const grid = resolveGrid(map?.grid, preferences.grid);
  async function visibility(visible: boolean) {
    if (!map || !adventure) { updatePreferences({ ...preferences, grid: visible }); return; }
    setBusy(true); setVisibilityDraft(visible); setError("");
    try { const saved = await saveGridSettings(map, adventure.id, { ...grid, visible }); setMap(saved); scope.onMapSaved?.(saved); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось сохранить видимость сетки"); } finally { setBusy(false); setVisibilityDraft(null); }
  }
  async function download() {
    if (!adventure || busy) return; setBusy(true); setError("");
    try {
      await scope.beforeAction?.(); const response = await fetch(`/api/adventures/${adventure.id}/export`);
      if (!response.ok) { await responseData(response); return; }
      const url = URL.createObjectURL(await response.blob()), link = document.createElement("a"); link.href = url; link.download = `adventure-${adventure.id}.dnd.json.gz`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Резервная копия скачана.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка экспорта"); } finally { setBusy(false); }
  }
  return <Dialog title="Настройки" onClose={() => { if (!busy) onClose(); }}>
    <div className="settings-tabs segment-control"><button disabled={busy} aria-pressed={tab === "general"} onClick={() => setTab("general")}>Общие</button>{adventure && <button disabled={busy} aria-pressed={tab === "adventure"} onClick={() => setTab("adventure")}>Приключение</button>}{map && <><button disabled={busy} aria-pressed={tab === "map"} onClick={() => setTab("map")}>Карта</button><button disabled={busy} aria-pressed={tab === "grid"} onClick={() => setTab("grid")}>Сетка</button></>}</div>
    {tab === "general" && <div className="stack"><div className="settings-switch"><div><strong>{map ? "Сетка этой карты" : "Сетка поля"}</strong><p className="muted">{map ? "Видимость сохраняется для выбранной карты." : "По умолчанию для карт без собственной настройки."}</p></div><input aria-label="Показывать сетку" type="checkbox" checked={visibilityDraft ?? grid.visible} disabled={busy} onChange={event => void visibility(event.target.checked)} /></div><div className="settings-switch"><div><strong>Подсказки управления</strong><p className="muted">Комбинации клавиш в панели боя.</p></div><input aria-label="Показывать подсказки" type="checkbox" checked={preferences.hints} onChange={event => updatePreferences({ ...preferences, hints: event.target.checked })} /></div><p className="muted">{map ? "Сетка сохраняется для карты, подсказки — в этом браузере." : "Общие параметры запоминаются в этом браузере."}</p><AdventureBackup expanded busy={busy} onRestored={value => { scope.onRestored?.(value); setNotice(`Восстановлено: ${value.name}`); }} /></div>}
    {tab === "adventure" && adventure && <div className="stack"><AdventureSettingsForm adventure={adventure} beforeSave={scope.beforeAction} onSaved={value => { setAdventure(value); scope.onAdventureSaved?.(value); setNotice("Приключение сохранено."); }} /><AdventureBackup expanded busy={busy} onExport={download} onRestored={value => { scope.onRestored?.(value); setNotice(`Восстановлено: ${value.name}`); }} /></div>}
    {tab === "map" && map && adventure && <MapSettingsForm map={map} adventureId={adventure.id} beforeSave={scope.beforeAction} onSaved={value => { setMap(value); scope.onMapSaved?.(value); setNotice("Карта сохранена."); }} />}
    {tab === "grid" && map && adventure && <div className="stack"><h3 className="section-title">Сетка: {map.name}</h3><label className="check-label"><input type="checkbox" checked={visibilityDraft ?? grid.visible} disabled={busy} onChange={event => void visibility(event.target.checked)} />Показывать сетку</label><p className="muted">Клетка: {grid.size} px · сдвиг: {grid.offsetX}, {grid.offsetY} px<br />Прозрачность линий: {Math.round(grid.opacity * 100)}%</p><p className="muted">Размер, выравнивание и цвет настраиваются поверх изображения. Параметры сохраняются только для этой карты.</p>{scope.onConfigureGrid ? <button className="primary-button" disabled={busy} onClick={() => { onClose(); scope.onConfigureGrid?.(); }}>Настроить на карте</button> : <Link className="primary-button" href={`${battleHref(adventure.id, map.id)}?grid=1`} onClick={onClose}>Настроить на карте</Link>}</div>}
    {busy && <p role="status" className="muted mt-4">Сохранение настроек…</p>}{error && <p role="alert" className="error-message">{error}</p>}{notice && <p role="status" className="success-message">{notice}</p>}
  </Dialog>;
}
