"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useBattle } from "./BattleProvider";
import type { BattleMapRecord, BattleScene, SceneToken } from "../domain/scene";
import type { BattleState } from "../domain/types";
import { DEFAULT_SCENE_ID } from "../domain/defaultIds";
import { DEFAULT_ADVENTURE_ID, type Adventure } from "../domain/adventure";
import { AdventureControls } from "./AdventureControls";
import { MapLibrary } from "./MapLibrary";

const inputClass = "mt-1 w-full rounded bg-neutral-800 p-2 text-neutral-100";
function snapshot(state: BattleState) {
  const tokens: SceneToken[] = state.tokens.map(token => {
    const enriched = token as SceneToken;
    return { ...token, effects: enriched.effects ?? [], stats: enriched.stats ?? { armorClass: null, resistances: [] },
      visibleToPlayers: enriched.visibleToPlayers ?? true };
  });
  return { tokens, round: state.round, journal: state.journal, selectedTokenId: state.selectedTokenId,
    turnTokenId: state.turnTokenId, viewport: state.viewport };
}
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
}

async function responseData<T>(response: Response): Promise<T> {
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Ошибка HTTP ${response.status}`);
  return body;
}

export function MapManager({ onMapChange }: { onMapChange: (id: string) => void }) {
  const { state, dispatch } = useBattle();
  const stateRef = useRef(state);
  const attemptedRound = useRef<number | null>(null);
  const [maps, setMaps] = useState<BattleMapRecord[]>([]);
  const [adventures, setAdventures] = useState<Adventure[]>([]);
  const [adventureId, setAdventureId] = useState(DEFAULT_ADVENTURE_ID);
  const [scene, setScene] = useState<BattleScene | null>(null);
  const [mapName, setMapName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { stateRef.current = state; }, [state]);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setAdventures(await fetch("/api/adventures").then(responseData<Adventure[]>));
        const [loaded, available] = await Promise.all([
          fetch(`/api/scenes/${DEFAULT_SCENE_ID}`).then(responseData<BattleScene>),
          fetch("/api/maps").then(responseData<BattleMapRecord[]>),
        ]);
        if (cancelled) return;
        if (stateRef.current.tokens.length) { setError("Сцена не загружена: на карте уже есть несохранённые токены."); return; }
        setScene(loaded); setMaps(available);
        dispatch({ type: "hydrate", state: { tokens: loaded.tokens, selectedTokenId: loaded.selectedTokenId,
          turnTokenId: loaded.turnTokenId, round: loaded.round, journal: loaded.journal, viewport: loaded.viewport } });
        onMapChange(loaded.mapId);
      } catch { if (!cancelled) setError("Карты недоступны. Проверьте PostgreSQL и перезапустите сайт."); }
      finally { if (!cancelled) setLoading(false); }
    }
    void load();
    return () => { cancelled = true; };
  }, [dispatch, onMapChange]);

  const saveCurrent = useCallback(async (nextMapId: string): Promise<boolean> => {
    if (!scene || busy) return false;
    setBusy(true); setError(""); setNotice("");
    try {
      const saved = await responseData<BattleScene>(await fetch(`/api/scenes/${scene.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...scene, mapId: nextMapId, name: nextMapId === scene.mapId ? scene.name : maps.find(map => map.id === nextMapId)?.name ?? scene.name,
          ...snapshot(state) }),
      }));
      setScene(saved); onMapChange(saved.mapId); setNotice("Сцена сохранена.");
      return true;
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось сохранить сцену"); return false; }
    finally { setBusy(false); }
  }, [scene, busy, state, maps, onMapChange]);

  useEffect(() => {
    if (!scene || busy || state.round <= scene.round || attemptedRound.current === state.round) return;
    attemptedRound.current = state.round;
    void saveCurrent(scene.mapId);
  }, [scene, busy, state.round, saveCurrent]);

  const dirty = scene ? stableJson(snapshot(state)) !== stableJson(snapshot({
    tokens: scene.tokens, round: scene.round, journal: scene.journal, selectedTokenId: scene.selectedTokenId,
    turnTokenId: scene.turnTokenId, viewport: scene.viewport,
  })) : false;
  const saveLabel = busy ? "Сохранение" : error ? "Ошибка сохранения" : dirty ? "Есть несохранённые изменения" : "Сохранено";

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file || !mapName.trim() || busy) return;
    setBusy(true); setError("");
    const form = new FormData(); form.set("name", mapName); form.set("image", file);
    form.set("adventureId", adventureId);
    try {
      const created = await responseData<BattleMapRecord>(await fetch("/api/maps", { method: "POST", body: form }));
      setMaps(previous => [...previous, created]); setMapName(""); setFile(null);
      setNotice("Карта добавлена. Выберите её в списке, чтобы привязать к сцене.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось добавить карту"); }
    finally { setBusy(false); }
  }

  async function createAdventure(name: string) {
    setBusy(true); setError("");
    try { const created = await fetch("/api/adventures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }).then(responseData<Adventure>); setAdventures(items => [...items, created]); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка создания"); }
    finally { setBusy(false); }
  }
  async function updateAdventure(value: Adventure) {
    setBusy(true); setError("");
    try { const updated = await fetch(`/api/adventures/${value.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }).then(responseData<Adventure>); setAdventures(items => items.map(item => item.id === updated.id ? updated : item)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка изменения"); }
    finally { setBusy(false); }
  }
  async function selectAdventure(id: string) {
    setBusy(true); setError("");
    try { const available = await fetch(`/api/maps?adventureId=${id}`).then(responseData<BattleMapRecord[]>); setMaps(available); setAdventureId(id); }
    catch { setError("Не удалось загрузить карты приключения"); }
    finally { setBusy(false); }
  }
  async function updateMap(value: BattleMapRecord) {
    setBusy(true); setError("");
    try { const updated = await fetch(`/api/maps/${value.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...value, adventureId, archived: value.archived ?? false, sortOrder: value.sortOrder ?? 0 }) }).then(responseData<BattleMapRecord>); setMaps(items => items.map(item => item.id === updated.id ? updated : item)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка изменения карты"); }
    finally { setBusy(false); }
  }
  async function reorder(ids: string[]) {
    setBusy(true); setError("");
    try { setMaps(await fetch("/api/maps", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adventureId, ids }) }).then(responseData<BattleMapRecord[]>)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка порядка карт"); }
    finally { setBusy(false); }
  }
  return <><AdventureControls adventures={adventures} selectedId={adventureId} busy={busy || loading} onSelect={id => void selectAdventure(id)} onCreate={createAdventure} onUpdate={updateAdventure} /><section className="border-t border-neutral-700 pt-3" aria-label="Карты">
    <details className="text-sm">
      <summary className="cursor-pointer rounded py-1 font-semibold focus-visible:outline-2 focus-visible:outline-blue-400">
        Карты{scene ? <span className="ml-1 font-normal text-neutral-400">· {scene.name}</span> : loading ? <span className="ml-1 font-normal text-neutral-400">· загрузка</span> : null}
        {scene && <span className={`ml-2 text-xs ${error ? "text-red-400" : busy ? "text-amber-300" : dirty ? "text-amber-300" : "text-green-400"}`} role="status" aria-label={saveLabel} title={saveLabel}>●</span>}
      </summary>
      <div className="space-y-2 pt-2">
        {scene ? <>
          <MapLibrary maps={maps} selectedId={scene.mapId} busy={busy} onSelect={id => void saveCurrent(id)} onUpdate={updateMap} onReorder={reorder} />
          <button className="w-full rounded bg-neutral-700 p-2 disabled:opacity-50" disabled={busy} onClick={() => void saveCurrent(scene.mapId)}>Сохранить бой</button>
          <details className="border-t border-neutral-700 pt-2">
            <summary className="cursor-pointer rounded p-1 focus-visible:outline-2 focus-visible:outline-blue-400">Добавить карту</summary>
            <form className="space-y-2 pt-2" onSubmit={upload}>
              <label className="block">Название новой карты<input className={inputClass} value={mapName} maxLength={150} onChange={event => setMapName(event.target.value)} required /></label>
              <label className="block">Изображение<input className={inputClass} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} required /></label>
              <button className="w-full rounded bg-neutral-700 p-2 disabled:opacity-50" disabled={busy || !file}>Загрузить карту</button>
            </form>
          </details>
        </> : !loading ? <p className="text-neutral-400">Сохранение пока недоступно.</p> : null}
        {notice && <p role="status" className="text-green-300">{notice}</p>}
        {error && <p role="alert" className="text-red-400">{error}</p>}
      </div>
    </details>
  </section></>;
}
