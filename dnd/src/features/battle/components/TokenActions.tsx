"use client";

import { useState, type FormEvent } from "react";
import type { Token, Viewport } from "../domain/types";
import styles from "./BattleMap.module.css";

type ActionMode = "damage" | "heal";

export function TokenActions({ token, viewport, leftInset = 8, rightInset = 8, onApply }: {
  token: Token; viewport: Viewport; leftInset?: number; rightInset?: number; onApply: (mode: ActionMode, amount: number) => void;
}) {
  const [mode, setMode] = useState<ActionMode | null>(null);
  const [amount, setAmount] = useState("1");
  const [error, setError] = useState("");
  if (token.hp === null) return null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!amount.trim() || !Number.isInteger(value) || value <= 0) { setError("Введите положительное целое число"); return; }
    if (mode) onApply(mode, value);
    setMode(null); setError("");
  }

  const x = viewport.offsetX + (token.x + 15) * viewport.scale;
  const y = viewport.offsetY + token.y * viewport.scale - 56;
  return <div className={styles.tokenActions} style={{ left: `clamp(${leftInset}px, ${x}px, calc(100% - ${164 + rightInset}px))`, top: `clamp(76px, ${y}px, calc(100% - 190px))` }} onPointerDown={event => event.stopPropagation()}>
    <div className="flex gap-1">
      <button type="button" className={styles.actionDamage} aria-label="Нанести урон" title="Нанести урон" disabled={token.hp === 0} onClick={() => { setMode(mode === "damage" ? null : "damage"); setError(""); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l5-5m-3 3 2 2m1-5 9-9 1-4-4 1-9 9 3 3Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <button type="button" className={styles.actionHeal} aria-label="Вылечить" title="Вылечить" disabled={token.hp === token.maxHp} onClick={() => { setMode(mode === "heal" ? null : "heal"); setError(""); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7Z" fill="currentColor" /></svg>
      </button>
    </div>
    {mode && <form className="mt-1 rounded-lg border border-neutral-600 bg-neutral-950/95 p-2 shadow-lg" onSubmit={submit}>
      <label className="block text-xs">{mode === "damage" ? "Урон" : "Лечение"}<input className="mt-1 w-full rounded bg-neutral-800 p-1 text-base" type="number" min="1" step="1" value={amount} onChange={event => setAmount(event.target.value)} autoFocus /></label>
      <button className="mt-2 w-full rounded bg-blue-700 px-2 py-1 text-sm" type="submit">Применить</button>
      {error && <p role="alert" className="mt-1 text-xs text-red-400">{error}</p>}
    </form>}
  </div>;
}
