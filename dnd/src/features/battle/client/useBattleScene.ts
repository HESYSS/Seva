"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useBattle } from "../components/BattleProvider";
import type { BattleMapRecord, BattleScene } from "../domain/scene";
import type { Adventure } from "../domain/adventure";
import type { LibraryEntry } from "../domain/library";
import { battleSnapshot, stableJson } from "../domain/sceneSnapshot";
import { distinctTokenColors } from "../domain/tokenFactory";
import { responseData } from "./http";
import { writeStoredString } from "../../workspace/browserState";
export function useBattleScene(adventureId: string, mapId: string) {
  const { state, dispatch } = useBattle();
  const stateRef = useRef(state), sceneRef = useRef<BattleScene | null>(null), inFlight = useRef<Promise<void> | null>(null), attemptedRound = useRef<number | null>(null);
  useEffect(() => { stateRef.current = state; }, [state]);
  const [scene, setScene] = useState<BattleScene | null>(null), [maps, setMaps] = useState<BattleMapRecord[]>([]), [adventure, setAdventure] = useState<Adventure>();
  const [entries, setEntries] = useState<LibraryEntry[]>([]), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [error, setError] = useState("");
  useEffect(() => { let cancelled = false; async function load() {
    try {
      const [available, adventures, loaded, library] = await Promise.all([
        fetch(`/api/maps?adventureId=${adventureId}`).then(responseData<BattleMapRecord[]>), fetch("/api/adventures").then(responseData<Adventure[]>),
        fetch(`/api/maps/${mapId}/scene?adventureId=${adventureId}`).then(responseData<BattleScene>), fetch(`/api/adventures/${adventureId}/library`).then(responseData<LibraryEntry[]>),
      ]);
      const chosen = adventures.find(item => item.id === adventureId);
      if (!chosen || !available.some(map => map.id === mapId) || loaded.mapId !== mapId) throw new Error("Карта не найдена в этом приключении");
      if (cancelled) return;
      sceneRef.current = loaded; setScene(loaded); setMaps(available); setAdventure(chosen); setEntries(library);
      dispatch({ type: "hydrate", state: { ...battleSnapshot(loaded), tokens: distinctTokenColors(loaded.tokens) } });
      writeStoredString("battle-selection", JSON.stringify({ adventureId, mapId })); writeStoredString(`battle-map:${adventureId}`, mapId);
    } catch (reason) { if (!cancelled) setError(`Сцена недоступна: ${reason instanceof Error ? reason.message : "проверьте PostgreSQL"}`); }
    finally { if (!cancelled) setLoading(false); }
  } void load(); return () => { cancelled = true; }; }, [adventureId, mapId, dispatch]);
  const save = useCallback(async () => {
    if (inFlight.current) return inFlight.current;
    const current = sceneRef.current;
    if (!current) {
      if (stateRef.current.tokens.length) throw new Error("Сохранение недоступно: сцена не загружена.");
      return;
    }
    if (stableJson(battleSnapshot(current)) === stableJson(battleSnapshot(stateRef.current))) return;
    setSaving(true); setError("");
    const pending = (async () => {
      try {
        const saved = await fetch(`/api/scenes/${current.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...current, ...battleSnapshot(stateRef.current) }) }).then(responseData<BattleScene>);
        sceneRef.current = saved; setScene(saved);
      } catch (reason) { const message = reason instanceof Error ? reason.message : "Ошибка сохранения"; setError(message); throw new Error(message); }
      finally { setSaving(false); inFlight.current = null; }
    })();
    inFlight.current = pending; return pending;
  }, []);
  useEffect(() => {
    if (!scene || saving || state.round <= scene.round || attemptedRound.current === state.round) return;
    attemptedRound.current = state.round; void save().catch(() => {});
  }, [scene, saving, state.round, save]);
  const dirty = scene ? stableJson(battleSnapshot(state)) !== stableJson(battleSnapshot(scene)) : state.tokens.length > 0;
  useEffect(() => { const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ""; } }; window.addEventListener("beforeunload", beforeUnload); return () => window.removeEventListener("beforeunload", beforeUnload); }, [dirty]);
  return { scene, maps, setMaps, adventure, setAdventure, entries, loading, saving, busy: loading || saving, error, dirty, save };
}
