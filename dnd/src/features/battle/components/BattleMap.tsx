"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useBattle } from "./BattleProvider";
import { orderedTokens } from "../domain/initiative";
import { createMonsterToken, createToken, tokenKinds } from "../domain/tokenFactory";
import type { Token, TokenKind } from "../domain/types";
import { screenToWorld, zoomAt } from "../domain/viewport";
import type { Monster } from "../repository/monsters";
import styles from "./BattleMap.module.css";
import { Sidebar } from "./Sidebar";
import { MapManager } from "./MapManager";
import { DEFAULT_MAP_ID } from "../domain/defaultIds";
import { TokenActions } from "./TokenActions";
import { TokenInspector } from "./TokenInspector";
import { JournalPanel } from "./JournalPanel";
import { DEFAULT_ADVENTURE_ID } from "../domain/adventure";
import { CreatureLibrary } from "./CreatureLibrary";
import { libraryToken, missingHeroes, type LibraryEntry } from "../domain/library";

const compactQuery = "(max-width: 900px)";
function subscribeToLayout(onChange: () => void) {
  const query = window.matchMedia(compactQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
function isCompactLayout() { return window.matchMedia(compactQuery).matches; }
function initiativeLabels(tokens: Token[]) {
  const totals = new Map<string, number>(), seen = new Map<string, number>(), labels = new Map<string, string>();
  for (const token of tokens) totals.set(token.label, (totals.get(token.label) ?? 0) + 1);
  for (const token of tokens) {
    const index = (seen.get(token.label) ?? 0) + 1;
    seen.set(token.label, index);
    labels.set(token.id, (totals.get(token.label) ?? 0) > 1 ? `${token.label} #${index}` : token.label);
  }
  return labels;
}

export function BattleMap({ monsters, initialAdventureId, initialMapId }: { monsters: Monster[]; initialAdventureId?: string; initialMapId?: string }) {
  const { state, dispatch } = useBattle();
  const compact = useSyncExternalStore(subscribeToLayout, isCompactLayout, () => false);
  const [leftOverride, setLeftOverride] = useState<boolean | null>(null), [rightOverride, setRightOverride] = useState<boolean | null>(null);
  const leftOpen = compact && rightOverride === true ? false : leftOverride ?? !compact;
  const rightOpen = rightOverride ?? !compact;
  const [hpInput, setHpInput] = useState("10"), [initiativeInput, setInitiativeInput] = useState("10"), [error, setError] = useState("");
  const [mapId, setMapId] = useState(DEFAULT_MAP_ID);
  const [adventureId, setAdventureId] = useState(DEFAULT_ADVENTURE_ID);
  const [transitioning, setTransitioning] = useState(true);
  const [journalOpen, setJournalOpen] = useState(false);
  const closeJournal = useCallback(() => setJournalOpen(false), []);
  const [zoomDown, setZoomDown] = useState(false), [spaceDown, setSpaceDown] = useState(false);
  const drag = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const pan = useRef<{ x: number; y: number } | null>(null);
  const initiativeRail = useRef<HTMLDivElement>(null);
  const selected = state.tokens.find(t => t.id === state.selectedTokenId);
  const ordered = orderedTokens(state.tokens);
  const labels = initiativeLabels(ordered);
  useEffect(() => {
    const rail = initiativeRail.current;
    const active = rail?.querySelector<HTMLElement>('[data-active="true"]');
    if (rail && active) rail.scrollTo({ left: active.offsetLeft - rail.clientWidth / 2 + active.clientWidth / 2, behavior: "smooth" });
  }, [state.turnTokenId]);
  useEffect(() => {
    function editable(target: EventTarget | null) { return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)); }
    function down(event: KeyboardEvent) {
      if (transitioning) return;
      if (editable(event.target)) return;
      if (event.code === "Space") { event.preventDefault(); setSpaceDown(true); }
      if (event.code === "KeyZ") { event.preventDefault(); setZoomDown(true); }
      if (event.code === "Escape") { setZoomDown(false); setSpaceDown(false); pan.current = null; }
      if (event.code === "Digit0") { event.preventDefault(); dispatch({ type: "viewport", value: { scale: 1, offsetX: 0, offsetY: 0 } }); }
      const directions: Record<string, [number, number]> = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] };
      const delta = directions[event.code];
      if (delta) { event.preventDefault(); dispatch({ type: "viewport", value: { ...state.viewport, offsetX: state.viewport.offsetX + delta[0], offsetY: state.viewport.offsetY + delta[1] } }); }
    }
    function up(event: KeyboardEvent) { if (event.code === "Space") { setSpaceDown(false); pan.current = null; } if (event.code === "KeyZ") setZoomDown(false); }
    function blur() { setSpaceDown(false); setZoomDown(false); pan.current = null; drag.current = null; }
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
  }, [dispatch, state.viewport, transitioning]);
  function placeAtMapCenter(token: ReturnType<typeof createToken>) {
    const center = screenToWorld(state.viewport, window.innerWidth / 2, window.innerHeight / 2);
    const index = state.tokens.length;
    return { ...token, x: center.x + (index % 4) * 36 - 54, y: center.y + Math.floor(index / 4) * 36 };
  }
  function togglePanel(side: "left" | "right") {
    if (side === "left") { const opening = !leftOpen; setLeftOverride(opening); if (opening && compact) setRightOverride(false); }
    else { const opening = !rightOpen; setRightOverride(opening); if (opening && compact) setLeftOverride(false); }
  }
  function selectToken(id: string) {
    dispatch({ type: "select", id });
    if (compact) { setRightOverride(true); setLeftOverride(false); }
  }
  function add(kind: TokenKind) {
    try {
      const token = createToken({ kind, hpInput, initiativeInput, index: state.tokens.length });
      dispatch({ type: "add", token: placeAtMapCenter(token) }); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Ошибка добавления"); }
  }
  function addMonster(monster: Monster) {
    try {
      dispatch({ type: "add", token: placeAtMapCenter(createMonsterToken(monster, state.tokens.length)) });
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Ошибка добавления монстра"); }
  }
  function addLibraryEntry(entry: LibraryEntry) {
    if (entry.kind === "hero" && !missingHeroes([entry], state.tokens).length) { setError("Этот герой уже находится на карте."); return; }
    dispatch({ type: "add", token: placeAtMapCenter(libraryToken(entry, state.tokens.length)) }); setError("");
  }
  function addGroup(entries: LibraryEntry[]) {
    const pending = missingHeroes(entries, state.tokens);
    pending.forEach((entry, index) => {
      const token = placeAtMapCenter(libraryToken(entry, state.tokens.length + index));
      dispatch({ type: "add", token: { ...token, x: token.x + index * 40 } });
    });
    setError(pending.length ? "" : "Все герои группы уже на карте.");
  }
  return <div data-adventure-id={adventureId} aria-busy={transitioning} className="relative h-screen min-h-[500px] overflow-hidden bg-neutral-950 text-neutral-100" onClickCapture={event => { if (transitioning) { event.preventDefault(); event.stopPropagation(); } }} onPointerDownCapture={event => { if (transitioning) { event.preventDefault(); event.stopPropagation(); } }}>
    <Sidebar side="left" open={leftOpen} onToggle={() => togglePanel("left")}>
      <div className="mt-4 space-y-4"><h2 className="font-semibold">Библиотека</h2><MapManager initialAdventureId={initialAdventureId} initialMapId={initialMapId} onMapChange={setMapId} onAdventureChange={setAdventureId} onBusyChange={setTransitioning} />
        <CreatureLibrary key={adventureId} adventureId={adventureId} onAdd={addLibraryEntry} onGroup={addGroup} />
        <h3 className="font-semibold">Герой и фигуры</h3>
        <label className="block">Инициатива героя и фигур<input className="mt-1 w-full rounded bg-neutral-800 p-2" type="number" value={initiativeInput} onChange={e => setInitiativeInput(e.target.value)} /></label>
        <label className="block">HP героя и фигур<input className="mt-1 w-full rounded bg-neutral-800 p-2" value={hpInput} onChange={e => setHpInput(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-2">{tokenKinds.map(k => <button key={k.kind} className="rounded bg-neutral-700 p-2 hover:bg-neutral-600" onClick={() => add(k.kind)}>+ {k.label}</button>)}</div>
        <h3 className="font-semibold">Монстры</h3><p className="text-xs text-neutral-400">HP и инициатива рассчитываются при добавлении.</p><div className="space-y-2">{monsters.map(monster => <button key={monster.key} className="flex w-full items-center gap-2 rounded bg-neutral-700 p-2 text-left hover:bg-neutral-600" onClick={() => addMonster(monster)}><span aria-hidden="true" className={styles.monsterIcon} style={{ backgroundImage: `${monster.image ? `url("${monster.image}"), ` : ""}url("/monster-fallback.svg")` }} /><span>+ {monster.name}</span></button>)}</div>
        {error && <p role="alert" className="text-red-400">{error}</p>}
      </div>
    </Sidebar>
    <main className="absolute inset-0"><h1 className="sr-only">Карта боя D&amp;D</h1>
      <div className={styles.viewport} aria-label="Поле боя" style={{ cursor: spaceDown ? "grab" : zoomDown ? "zoom-in" : "default" }} onWheel={e => { if (!zoomDown) return; e.preventDefault(); const rect = e.currentTarget.getBoundingClientRect(); dispatch({ type: "viewport", value: zoomAt(state.viewport, e.clientX - rect.left, e.clientY - rect.top, e.deltaY < 0 ? 1.1 : 1 / 1.1) }); }} onPointerDown={e => { if (spaceDown && e.button === 0) { pan.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); } }} onPointerMove={e => { if (pan.current) { dispatch({ type: "viewport", value: { ...state.viewport, offsetX: state.viewport.offsetX + e.clientX - pan.current.x, offsetY: state.viewport.offsetY + e.clientY - pan.current.y } }); pan.current = { x: e.clientX, y: e.clientY }; return; } if (!drag.current) return; const rect = e.currentTarget.getBoundingClientRect(); const world = screenToWorld(state.viewport, e.clientX - rect.left, e.clientY - rect.top); dispatch({ type: "move", id: drag.current.id, x: world.x - drag.current.offsetX, y: world.y - drag.current.offsetY }); }} onPointerUp={() => { drag.current = null; pan.current = null; }}>
      <div className={styles.world} style={{ transform: `translate(${state.viewport.offsetX}px, ${state.viewport.offsetY}px) scale(${state.viewport.scale})`, backgroundImage: !mapId ? "none" : mapId === DEFAULT_MAP_ID ? `url(/api/maps/${mapId}/image), url(/maps/battle.jpg)` : `url(/api/maps/${mapId}/image)` }}>
        <div className={styles.grid} />
        {state.tokens.map(token => <button key={token.id} className={`${styles.token} ${styles[token.kind]} ${token.hp === 0 ? styles.defeated : ""} ${state.turnTokenId === token.id ? styles.currentTurn : ""}`}
          style={{ left: token.x, top: token.y, backgroundColor: token.color, backgroundImage: token.image ? `url(${token.image})` : undefined, backgroundSize: "cover",
            "--token-color": token.color, "--health-progress": `${100 * (token.hp ?? token.maxHp ?? 1) / Math.max(1, token.maxHp ?? 1)}%` } as CSSProperties}
          aria-label={`${token.label} ${token.id.slice(0, 6)}${token.hp === null ? "" : `, HP ${token.hp} из ${token.maxHp}`}${state.turnTokenId === token.id ? ", текущий ход" : ""}${token.effects?.length ? `, статусы: ${token.effects.map(effect => effect.name).join(", ")}` : ""}`}
          aria-pressed={selected?.id === token.id}
          onPointerDown={e => { if (spaceDown) return; const rect = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect(); const world = screenToWorld(state.viewport, e.clientX - rect.left, e.clientY - rect.top); drag.current = { id: token.id, offsetX: world.x - token.x, offsetY: world.y - token.y }; e.currentTarget.setPointerCapture(e.pointerId); selectToken(token.id); }}
          onPointerUp={() => { drag.current = null; }} onClick={() => selectToken(token.id)}>
          {!!token.effects?.length && <span className={styles.statusBadges} aria-hidden="true">
            {token.effects.slice(0, 3).map(effect => <span key={effect.id} title={`${effect.name}: ${effect.remainingRounds ?? "без срока"}`}>
              {effect.remainingRounds ?? "∞"}
            </span>)}
            {token.effects.length > 3 && <span title={`Ещё ${token.effects.length - 3} статусов`}>+{token.effects.length - 3}</span>}
          </span>}
        </button>)}
      </div></div>
      {selected && <TokenActions key={selected.id} token={selected} viewport={state.viewport} leftInset={!compact && leftOpen ? 308 : 8} rightInset={!compact && rightOpen ? 308 : 8} onApply={(mode, amount) => dispatch({ type: mode, id: selected.id, amount })} />}
      {ordered.length > 0 && <div className={styles.initiativeDock} style={{ left: leftOpen ? 308 : 64, right: rightOpen ? 308 : 64 }}><div ref={initiativeRail} className={styles.initiativeRail} aria-label="Очередь ходов"><ol className={styles.initiativeList}>{ordered.map(token => <li key={token.id}><button className={styles.initiativePortrait} data-active={state.turnTokenId === token.id} aria-pressed={selected?.id === token.id} aria-label={`${labels.get(token.id)}, инициатива ${token.initiative}, жетон ${token.id.slice(0, 6)}`} title={`${labels.get(token.id)} · ${token.initiative}`} style={{ backgroundColor: token.color, backgroundImage: token.image ? `url(${token.image})` : undefined }} onClick={() => selectToken(token.id)} /></li>)}</ol></div></div>}
    </main>
    <Sidebar side="right" open={rightOpen} onToggle={() => togglePanel("right")} footer={<><p className="mb-3 text-xs leading-5 text-neutral-400">Z + колесо — масштаб к курсору<br />Пробел + перетаскивание — двигать карту<br />0 — сбросить вид</p><p className="mb-2 text-sm text-neutral-300">Раунд {state.round}</p><button className="w-full rounded bg-blue-700 p-3 font-semibold disabled:opacity-50" disabled={!ordered.length} onClick={() => dispatch({ type: "next-turn" })}>Закончить ход</button></>}>
      <div className="mt-4 space-y-3"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Панель боя</h2><button className="rounded border border-neutral-600 px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-blue-400" onClick={() => setJournalOpen(true)}>Журнал</button></div>
        {selected && <TokenInspector key={selected.id} token={selected} dispatch={dispatch} />}
        {!selected && <p className="text-sm text-neutral-400">Выберите жетон на карте или в очереди ходов.</p>}</div>
    </Sidebar>
    {journalOpen && <JournalPanel entries={state.journal} onClose={closeJournal} />}
    {transitioning && <div className="absolute inset-0 z-[100] flex cursor-wait items-center justify-center bg-black/20"><p role="status" className="rounded bg-neutral-900 px-4 py-2 text-sm">Загрузка и сохранение…</p></div>}
  </div>;
}
