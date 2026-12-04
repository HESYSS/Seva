"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BattleMapRecord } from "../domain/scene";
import { resolveGrid, type GridSettings } from "../domain/grid";
import { stableJson } from "../domain/sceneSnapshot";
import { saveGridSettings } from "./http";

export function useGridCalibration({ map, adventureId, defaultVisible, initialEditing, onSaved }: {
  map?: BattleMapRecord; adventureId: string; defaultVisible: boolean; initialEditing: boolean; onSaved: (map: BattleMapRecord) => void;
}) {
  const [requested, setRequested] = useState(initialEditing), [draft, setDraft] = useState<GridSettings | null>(null);
  const currentMap = useRef(map), inFlight = useRef<Promise<BattleMapRecord> | null>(null);
  useEffect(() => { currentMap.current = map; }, [map]);
  const stored = resolveGrid(map?.grid, defaultVisible);
  const preview = draft ?? (requested && map ? { ...stored, visible: true } : null);
  const dirty = !!preview && stableJson(preview) !== stableJson(stored);
  const save = useCallback(async (value: GridSettings) => {
    if (inFlight.current) return inFlight.current;
    if (!currentMap.current) throw new Error("Карта ещё не загружена");
    const pending = saveGridSettings(currentMap.current, adventureId, value).then(saved => { currentMap.current = saved; onSaved(saved); return saved; }).finally(() => { inFlight.current = null; });
    inFlight.current = pending; return pending;
  }, [adventureId, onSaved]);
  function close() {
    setDraft(null); setRequested(false);
    const url = new URL(location.href);
    if (url.searchParams.has("grid")) { url.searchParams.delete("grid"); history.replaceState(null, "", url.pathname + url.search + url.hash); }
  }
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", beforeUnload); return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);
  return { stored, preview, dirty, editing: !!preview, change: setDraft, begin: () => { setDraft({ ...stored, visible: true }); setRequested(true); }, close, save };
}
