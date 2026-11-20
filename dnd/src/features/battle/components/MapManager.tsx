"use client";

import { useState, type FormEvent } from "react";
import { useBattle } from "./BattleProvider";
import type { BattleMapRecord, BattleScene, SceneToken } from "../domain/scene";
import { DEFAULT_SCENE_ID } from "../domain/defaultIds";

const inputClass = "mt-1 w-full rounded bg-neutral-800 p-2 text-neutral-100";

async function responseData<T>(response: Response): Promise<T> {
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Ошибка HTTP ${response.status}`);
  return body;
}

export function MapManager({ onMapChange }: { onMapChange: (id: string) => void }) {
  const { state, dispatch } = useBattle();
  const [keyInput, setKeyInput] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [maps, setMaps] = useState<BattleMapRecord[]>([]);
  const [scene, setScene] = useState<BattleScene | null>(null);
  const [mapName, setMapName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function auth(token: string) { return { Authorization: `Bearer ${token}` }; }
  async function connect(event: FormEvent) {
    event.preventDefault();
    if (state.tokens.length) { setError("Подключите сцену до добавления токенов, чтобы не потерять текущий бой."); return; }
    setBusy(true); setError("");
    try {
      const [loaded, available] = await Promise.all([
        fetch(`/api/scenes/${DEFAULT_SCENE_ID}`, { headers: auth(keyInput) }).then(responseData<BattleScene>),
        fetch("/api/maps", { headers: auth(keyInput) }).then(responseData<BattleMapRecord[]>),
      ]);
      setAdminToken(keyInput); setKeyInput(""); setScene(loaded); setMaps(available);
      dispatch({ type: "hydrate", state: { tokens: loaded.tokens, selectedTokenId: loaded.selectedTokenId,
        turnTokenId: loaded.turnTokenId, viewport: loaded.viewport } });
      onMapChange(loaded.mapId);
      setNotice(`Сцена «${loaded.name}» загружена.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось подключиться"); }
    finally { setBusy(false); }
  }

  async function saveCurrent(nextMapId: string): Promise<boolean> {
    if (!scene || busy) return false;
    setBusy(true); setError(""); setNotice("");
    const tokens: SceneToken[] = state.tokens.map(token => {
      const enriched = token as SceneToken;
      return { ...token, effects: enriched.effects ?? [], stats: enriched.stats ?? { armorClass: null, resistances: [] },
        visibleToPlayers: enriched.visibleToPlayers ?? true };
    });
    try {
      const saved = await responseData<BattleScene>(await fetch(`/api/scenes/${scene.id}`, {
        method: "PUT", headers: { ...auth(adminToken), "Content-Type": "application/json" },
        body: JSON.stringify({ ...scene, mapId: nextMapId, name: nextMapId === scene.mapId ? scene.name : maps.find(map => map.id === nextMapId)?.name ?? scene.name,
          tokens, selectedTokenId: state.selectedTokenId,
          turnTokenId: state.turnTokenId, viewport: state.viewport }),
      }));
      setScene(saved); onMapChange(saved.mapId); setNotice("Сцена сохранена.");
      return true;
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось сохранить сцену"); return false; }
    finally { setBusy(false); }
  }

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file || !mapName.trim() || busy) return;
    setBusy(true); setError("");
    const form = new FormData(); form.set("name", mapName); form.set("image", file);
    try {
      const created = await responseData<BattleMapRecord>(await fetch("/api/maps", { method: "POST", headers: auth(adminToken), body: form }));
      setMaps(previous => [...previous, created]); setMapName(""); setFile(null);
      setNotice("Карта добавлена. Выберите её в списке, чтобы привязать к сцене.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось добавить карту"); }
    finally { setBusy(false); }
  }

  return <section className="space-y-2 border-b border-neutral-700 pb-4" aria-label="Карты и сохранение">
    <h2 className="font-semibold">Карта сцены</h2>
    {!scene ? <form className="space-y-2" onSubmit={connect}>
      <label className="block text-sm">Ключ мастера<input className={inputClass} type="password" autoComplete="off" value={keyInput} onChange={event => setKeyInput(event.target.value)} required /></label>
      <button className="w-full rounded bg-blue-700 p-2 disabled:opacity-50" disabled={busy}>Подключить сцену</button>
    </form> : <>
      <label className="block text-sm">Карта<select className={inputClass} value={scene.mapId} disabled={busy} onChange={event => void saveCurrent(event.target.value)}>
        {maps.map(map => <option key={map.id} value={map.id}>{map.name}</option>)}
      </select></label>
      <button className="w-full rounded bg-neutral-700 p-2 disabled:opacity-50" disabled={busy} onClick={() => void saveCurrent(scene.mapId)}>Сохранить бой</button>
      <details className="border-t border-neutral-700 pt-2 text-sm">
        <summary className="cursor-pointer rounded p-1 focus-visible:outline-2 focus-visible:outline-blue-400">Добавить карту</summary>
        <form className="space-y-2 pt-2" onSubmit={upload}>
          <label className="block">Название новой карты<input className={inputClass} value={mapName} maxLength={150} onChange={event => setMapName(event.target.value)} required /></label>
          <label className="block">Изображение<input className={inputClass} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} required /></label>
          <button className="w-full rounded bg-neutral-700 p-2 disabled:opacity-50" disabled={busy || !file}>Загрузить карту</button>
        </form>
      </details>
    </>}
    {notice && <p role="status" className="text-sm text-green-300">{notice}</p>}
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
  </section>;
}
