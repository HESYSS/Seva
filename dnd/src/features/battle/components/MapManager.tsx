"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useBattle } from "./BattleProvider";
import type { BattleMapRecord, BattleScene, SceneToken } from "../domain/scene";
import type { BattleState } from "../domain/types";
import { initialBattleState } from "../domain/reducer";
import { DEFAULT_ADVENTURE_ID, type Adventure } from "../domain/adventure";
import { AdventureControls } from "./AdventureControls";
import { MapLibrary } from "./MapLibrary";
import { AdventureBackup } from "./AdventureBackup";

const inputClass = "mt-1 w-full rounded bg-neutral-800 p-2 text-neutral-100";
export function battleSnapshot(state: BattleState) {
  const tokens: SceneToken[] = state.tokens.map(token => {
    const enriched = token as SceneToken;
    return { ...token, effects: enriched.effects ?? [], stats: enriched.stats ?? { armorClass: null, resistances: [] }, visibleToPlayers: enriched.visibleToPlayers ?? true };
  });
  return { tokens, round: state.round, journal: state.journal, selectedTokenId: state.selectedTokenId, turnTokenId: state.turnTokenId, viewport: state.viewport };
}
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
}
export async function responseData<T>(response: Response): Promise<T> {
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Ошибка HTTP ${response.status}`);
  return body;
}
const loadMaps = (id: string) => fetch(`/api/maps?adventureId=${id}`).then(responseData<BattleMapRecord[]>);
const loadScene = (map: string, adventure: string) => fetch(`/api/maps/${map}/scene?adventureId=${adventure}`).then(responseData<BattleScene>);

export function MapManager({ onMapChange, onAdventureChange, onBusyChange, initialAdventureId, initialMapId }: {
  onMapChange: (id: string) => void; onAdventureChange: (id: string) => void; onBusyChange: (busy: boolean) => void;
  initialAdventureId?: string; initialMapId?: string;
}) {
  const { state, dispatch } = useBattle();
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);
  const sceneRef = useRef<BattleScene | null>(null);
  const locked = useRef(false), attemptedRound = useRef<number | null>(null);
  const [maps, setMaps] = useState<BattleMapRecord[]>([]), [adventures, setAdventures] = useState<Adventure[]>([]);
  const [adventureId, setAdventureId] = useState(DEFAULT_ADVENTURE_ID), [scene, setScene] = useState<BattleScene | null>(null);
  const [mapName, setMapName] = useState(""), [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [ready, setReady] = useState(false);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  useEffect(() => { onBusyChange(busy || loading); }, [busy, loading, onBusyChange]);

  const activate = useCallback((id: string, available: BattleMapRecord[], loaded: BattleScene | null) => {
    sceneRef.current = loaded; setScene(loaded); setMaps(available); setAdventureId(id); onAdventureChange(id);
    attemptedRound.current = null;
    dispatch({ type: "hydrate", state: loaded ? battleSnapshot(loaded) : { ...initialBattleState, tokens: [], journal: [] } });
    onMapChange(loaded?.mapId ?? "");
    try {
      localStorage.setItem("battle-selection", JSON.stringify({ adventureId: id, mapId: loaded?.mapId ?? null }));
      if (loaded) localStorage.setItem(`battle-map:${id}`, loaded.mapId);
    } catch { /* Optional preference. */ }
  }, [dispatch, onAdventureChange, onMapChange]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const items = await fetch("/api/adventures").then(responseData<Adventure[]>);
        let previous: { adventureId?: string; mapId?: string } = {};
        try { previous = JSON.parse(localStorage.getItem("battle-selection") ?? "{}"); } catch { /* Use default. */ }
        const chosen = initialAdventureId ? items.find(item => item.id === initialAdventureId) : items.find(item => item.id === previous.adventureId) ?? items.find(item => !item.archived) ?? items[0];
        if (!chosen) throw new Error("Приключения не найдены");
        const available = await loadMaps(chosen.id);
        const map = initialMapId ? available.find(item => item.id === initialMapId) : available.find(item => item.id === previous.mapId) ?? available.find(item => !item.archived);
        if (initialMapId && !map) throw new Error("Карта не найдена в этом приключении");
        const loaded = map ? await loadScene(map.id, chosen.id) : null;
        if (cancelled) return;
        setAdventures(items); activate(chosen.id, available, loaded); setReady(true);
      } catch { if (!cancelled) setError("Сохранение недоступно. Проверьте PostgreSQL и примените миграции."); }
      finally { if (!cancelled) setLoading(false); }
    }
    void load(); return () => { cancelled = true; };
  }, [activate, initialAdventureId, initialMapId]);

  const persist = useCallback(async () => {
    const current = sceneRef.current;
    if (!current) {
      if (stateRef.current.tokens.length) throw new Error("Сначала добавьте карту: текущий бой ещё не привязан к карте.");
      return;
    }
    const saved = await fetch(`/api/scenes/${current.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...current, ...battleSnapshot(stateRef.current) }) }).then(responseData<BattleScene>);
    sceneRef.current = saved; setScene(saved);
  }, []);
  async function run(operation: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(""); setNotice("");
    try { await operation(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось выполнить действие"); }
    finally { locked.current = false; setBusy(false); }
  }
  const save = useCallback(async () => {
    if (locked.current || !sceneRef.current) return;
    locked.current = true; setBusy(true); setError("");
    try { await persist(); setNotice("Сцена сохранена."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка сохранения"); }
    finally { locked.current = false; setBusy(false); }
  }, [persist]);
  useEffect(() => {
    if (!scene || busy || state.round <= scene.round || attemptedRound.current === state.round) return;
    attemptedRound.current = state.round; void save();
  }, [scene, busy, state.round, save]);
  const dirty = scene ? stableJson(battleSnapshot(state)) !== stableJson(battleSnapshot(scene)) : state.tokens.length > 0;
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", beforeUnload); return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);
  const saveLabel = busy ? "Сохранение" : error ? "Ошибка сохранения" : dirty ? "Есть несохранённые изменения" : "Сохранено";

  async function switchTo(id: string, mapId?: string) {
    await run(async () => {
      await persist();
      const available = await loadMaps(id);
      let remembered: string | null = null;
      try { remembered = localStorage.getItem(`battle-map:${id}`); } catch { /* Optional preference. */ }
      const target = mapId ? available.find(map => map.id === mapId) : available.find(map => map.id === remembered) ?? available.find(map => !map.archived);
      if (mapId && !target) throw new Error("Карта не найдена в приключении");
      const loaded = target ? await loadScene(target.id, id) : null;
      activate(id, available, loaded);
    });
  }
  async function upload(event: FormEvent) {
    event.preventDefault(); if (!file || !mapName.trim()) return;
    await run(async () => {
      const form = new FormData(); form.set("name", mapName); form.set("image", file); form.set("adventureId", adventureId);
      const created = await fetch("/api/maps", { method: "POST", body: form }).then(responseData<BattleMapRecord>);
      const available = await loadMaps(adventureId); setMaps(available); setMapName(""); setFile(null);
      if (!sceneRef.current) {
        const loaded = await loadScene(created.id, adventureId), pending = stateRef.current;
        activate(adventureId, available, loaded);
        if (pending.tokens.length) dispatch({ type: "hydrate", state: pending });
      }
      setNotice("Карта добавлена.");
    });
  }
  async function createAdventure(name: string) {
    await run(async () => {
      const created = await fetch("/api/adventures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }).then(responseData<Adventure>);
      setAdventures(items => [...items, created]); setNotice("Приключение создано. Выберите его в списке.");
    });
  }
  async function updateAdventure(value: Adventure) {
    await run(async () => {
      await persist();
      const updated = await fetch(`/api/adventures/${value.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }).then(responseData<Adventure>);
      setAdventures(items => items.map(item => item.id === updated.id ? updated : item));
    });
  }
  async function updateMap(value: BattleMapRecord) {
    await run(async () => {
      await persist();
      const updated = await fetch(`/api/maps/${value.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...value, adventureId, archived: value.archived ?? false, sortOrder: value.sortOrder ?? 0 }) }).then(responseData<BattleMapRecord>);
      setMaps(items => items.map(item => item.id === updated.id ? updated : item));
    });
  }
  async function reorder(ids: string[]) {
    await run(async () => { setMaps(await fetch("/api/maps", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adventureId, ids }) }).then(responseData<BattleMapRecord[]>)); });
  }
  async function exportCurrent() {
    await run(async () => {
      await persist();
      const response = await fetch(`/api/adventures/${adventureId}/export`);
      if (!response.ok) { await responseData(response); return; }
      const url = URL.createObjectURL(await response.blob()), link = document.createElement("a");
      link.href = url; link.download = `adventure-${adventureId}.dnd.json.gz`; document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Резервная копия скачана.");
    });
  }
  return <>
    <AdventureControls adventures={adventures} selectedId={adventureId} busy={busy || loading || !ready} onSelect={id => void switchTo(id)} onCreate={createAdventure} onUpdate={updateAdventure} />
    {ready && <AdventureBackup busy={busy} onExport={exportCurrent} onRestored={adventure => setAdventures(items => [...items, adventure])} />}
    <section className="border-t border-neutral-700 pt-3" aria-label="Карты"><details className="text-sm">
      <summary className="cursor-pointer rounded py-1 font-semibold">Карты<span className="ml-1 font-normal text-neutral-400">{loading ? "· загрузка" : scene ? `· ${maps.find(map => map.id === scene.mapId)?.name ?? scene.name}` : ""}</span>
        {ready && <span className={`ml-2 text-xs ${error ? "text-red-400" : busy || dirty ? "text-amber-300" : "text-green-400"}`} role="status" aria-label={saveLabel} title={saveLabel}>●</span>}
      </summary>
      <div className="space-y-2 pt-2">
        {ready && <>
          <MapLibrary maps={maps} selectedId={scene?.mapId} busy={busy} onSelect={id => void switchTo(adventureId, id)} onUpdate={updateMap} onReorder={reorder} />
          {scene && <button className="w-full rounded bg-neutral-700 p-2 disabled:opacity-50" disabled={busy} onClick={() => void save()}>Сохранить бой</button>}
          <details className="border-t border-neutral-700 pt-2"><summary className="cursor-pointer p-1">Добавить карту</summary>
            <form className="space-y-2 pt-2" onSubmit={upload}>
              <label className="block">Название новой карты<input className={inputClass} value={mapName} maxLength={150} onChange={event => setMapName(event.target.value)} required /></label>
              <label className="block">Изображение<input className={inputClass} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} required /></label>
              <button className="w-full rounded bg-neutral-700 p-2 disabled:opacity-50" disabled={busy || !file}>Загрузить карту</button>
            </form>
          </details>
        </>}
        {!ready && !loading && <p className="text-neutral-400">Сохранение пока недоступно.</p>}
        {notice && <p role="status" className="text-green-300">{notice}</p>}
      </div>
    </details>{error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}</section>
  </>;
}

