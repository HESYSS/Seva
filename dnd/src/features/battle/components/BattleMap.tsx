"use client";
import { useEffect, useReducer, useRef, useState } from "react";
import { battleReducer, initialBattleState } from "../domain/reducer";
import { orderedTokens } from "../domain/initiative";
import { createToken, tokenKinds } from "../domain/tokenFactory";
import type { TokenKind } from "../domain/types";
import { screenToWorld, zoomAt } from "../domain/viewport";
import type { Monster } from "../repository/monsters";
import styles from "./BattleMap.module.css";

export function BattleMap({ monsters }: { monsters: Monster[] }) {
  const [state, dispatch] = useReducer(battleReducer, initialBattleState);
  const [leftOpen, setLeftOpen] = useState(true), [rightOpen, setRightOpen] = useState(true);
  const [hpInput, setHpInput] = useState("10"), [initiativeInput, setInitiativeInput] = useState("10"), [error, setError] = useState("");
  const [zoomMode, setZoomMode] = useState(false), [spaceDown, setSpaceDown] = useState(false);
  const drag = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const pan = useRef<{ x: number; y: number } | null>(null);
  const selected = state.tokens.find(t => t.id === state.selectedTokenId);
  const ordered = orderedTokens(state.tokens);
  useEffect(() => {
    function editable(target: EventTarget | null) { return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)); }
    function down(event: KeyboardEvent) {
      if (editable(event.target)) return;
      if (event.code === "Space") { event.preventDefault(); setSpaceDown(true); }
      if (event.code === "Escape") { setZoomMode(false); setSpaceDown(false); pan.current = null; }
      const directions: Record<string, [number, number]> = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] };
      const delta = directions[event.code];
      if (delta) { event.preventDefault(); dispatch({ type: "viewport", value: { ...state.viewport, offsetX: state.viewport.offsetX + delta[0], offsetY: state.viewport.offsetY + delta[1] } }); }
    }
    function up(event: KeyboardEvent) { if (event.code === "Space") { setSpaceDown(false); pan.current = null; } }
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [state.viewport]);
  function add(kind: TokenKind) {
    try {
      const token = createToken({ kind, hpInput, initiativeInput, index: state.tokens.length });
      dispatch({ type: "add", token }); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Ошибка добавления"); }
  }
  function addMonster(monster: Monster) {
    try {
      dispatch({ type: "add", token: createToken({ kind: "monster", hpInput: String(monster.hp), initiativeInput, index: state.tokens.length, label: monster.name, image: monster.image }) });
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Ошибка добавления монстра"); }
  }
  return <div className="flex h-screen min-h-[500px] bg-neutral-950 text-neutral-100">
    <aside className={`${leftOpen ? "w-64" : "w-12"} shrink-0 overflow-auto border-r border-neutral-700 bg-neutral-900 p-3`}>
      <button className="rounded border border-neutral-600 px-2 py-1" aria-label={leftOpen ? "Скрыть панель токенов" : "Показать панель токенов"} onClick={() => setLeftOpen(!leftOpen)}>{leftOpen ? "←" : "→"}</button>
      {leftOpen && <div className="mt-4 space-y-4"><h2 className="font-semibold">Токены</h2>
        <label className="block">Инициатива<input className="mt-1 w-full rounded bg-neutral-800 p-2" type="number" value={initiativeInput} onChange={e => setInitiativeInput(e.target.value)} /></label>
        <label className="block">HP<input className="mt-1 w-full rounded bg-neutral-800 p-2" value={hpInput} onChange={e => setHpInput(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-2">{tokenKinds.map(k => <button key={k.kind} className="rounded bg-neutral-700 p-2 hover:bg-neutral-600" onClick={() => add(k.kind)}>+ {k.label}</button>)}</div>
        <h3 className="font-semibold">Монстры</h3><div className="space-y-2">{monsters.map(monster => <button key={monster.key} className="block w-full rounded bg-neutral-700 p-2 text-left hover:bg-neutral-600" onClick={() => addMonster(monster)}>+ {monster.name}</button>)}</div>
        {error && <p role="alert" className="text-red-400">{error}</p>}
        {selected && <div className="space-y-2 border-t border-neutral-700 pt-3"><p>Выбран: {selected.label}</p>
          {selected.hp !== null && <button className="rounded bg-amber-700 p-2" onClick={() => { const raw = prompt("Урон"); if (raw === null) return; const amount = Number(raw); if (Number.isFinite(amount) && amount >= 0) dispatch({ type: "damage", id: selected.id, amount }); else setError("Неверный урон"); }}>Нанести урон</button>}
          <button className="rounded bg-red-800 p-2" onClick={() => dispatch({ type: "remove", id: selected.id })}>Удалить токен</button></div>}
      </div>}
    </aside>
    <main className="relative min-w-0 flex-1 p-3"><div className="mb-2 flex items-center gap-3"><h1 className="font-semibold">Карта боя D&amp;D</h1><button aria-pressed={zoomMode} className={`rounded px-3 py-1 ${zoomMode ? "bg-blue-700" : "bg-neutral-700"}`} onClick={() => setZoomMode(!zoomMode)}>Масштаб</button><button className="rounded bg-neutral-700 px-3 py-1" onClick={() => dispatch({ type: "viewport", value: { scale: 1, offsetX: 0, offsetY: 0 } })}>Сбросить масштаб</button><span className="text-sm text-neutral-400">{Math.round(state.viewport.scale * 100)}%</span></div>
      <div className={styles.viewport} aria-label="Поле боя" style={{ cursor: spaceDown ? "grab" : zoomMode ? "zoom-in" : "default" }} onWheel={e => { if (!zoomMode) return; e.preventDefault(); const rect = e.currentTarget.getBoundingClientRect(); dispatch({ type: "viewport", value: zoomAt(state.viewport, e.clientX - rect.left, e.clientY - rect.top, e.deltaY < 0 ? 1.1 : 1 / 1.1) }); }} onPointerDown={e => { if (spaceDown && e.button === 0) { pan.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); } }} onPointerMove={e => { if (pan.current) { dispatch({ type: "viewport", value: { ...state.viewport, offsetX: state.viewport.offsetX + e.clientX - pan.current.x, offsetY: state.viewport.offsetY + e.clientY - pan.current.y } }); pan.current = { x: e.clientX, y: e.clientY }; return; } if (!drag.current) return; const rect = e.currentTarget.getBoundingClientRect(); const world = screenToWorld(state.viewport, e.clientX - rect.left, e.clientY - rect.top); dispatch({ type: "move", id: drag.current.id, x: world.x - drag.current.offsetX, y: world.y - drag.current.offsetY }); }} onPointerUp={() => { drag.current = null; pan.current = null; }}>
      <div className={styles.world} style={{ transform: `translate(${state.viewport.offsetX}px, ${state.viewport.offsetY}px) scale(${state.viewport.scale})` }}><div className={styles.grid} />{state.tokens.map(token => <button key={token.id} className={`${styles.token} ${styles[token.kind]}`} style={{ left: token.x, top: token.y, backgroundColor: token.color, backgroundImage: token.image ? `url(${token.image})` : undefined, backgroundSize: "cover" }} aria-label={`${token.label} ${token.id.slice(0, 6)}`} aria-pressed={selected?.id === token.id} onPointerDown={e => { if (spaceDown) return; const rect = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect(); const world = screenToWorld(state.viewport, e.clientX - rect.left, e.clientY - rect.top); drag.current = { id: token.id, offsetX: world.x - token.x, offsetY: world.y - token.y }; e.currentTarget.setPointerCapture(e.pointerId); dispatch({ type: "select", id: token.id }); }} onPointerUp={() => { drag.current = null; }} onClick={() => dispatch({ type: "select", id: token.id })}>{token.hp !== null && <span className={styles.hp} style={{ width: `${100 * token.hp / Math.max(1, token.maxHp ?? 1)}%` }} />}</button>)}</div></div></main>
    <aside className={`${rightOpen ? "w-60" : "w-12"} shrink-0 overflow-auto border-l border-neutral-700 bg-neutral-900 p-3`}><button className="rounded border border-neutral-600 px-2 py-1" aria-label={rightOpen ? "Скрыть инициативу" : "Показать инициативу"} onClick={() => setRightOpen(!rightOpen)}>{rightOpen ? "→" : "←"}</button>
      {rightOpen && <div className="mt-4"><h2 className="font-semibold">Инициатива</h2><button className="my-3 rounded bg-blue-700 p-2 disabled:opacity-50" disabled={!ordered.length} onClick={() => dispatch({ type: "next-turn" })}>Закончить ход</button><ol className="space-y-2">{ordered.map(token => <li key={token.id} className={`rounded p-2 ${state.turnTokenId === token.id ? "bg-blue-800" : "bg-neutral-800"}`}><button className="w-full text-left" onClick={() => dispatch({ type: "select", id: token.id })}>{token.label} · {token.initiative}{token.hp !== null ? ` · HP ${token.hp}/${token.maxHp}` : ""}</button></li>)}</ol></div>}
    </aside>
  </div>;
}
