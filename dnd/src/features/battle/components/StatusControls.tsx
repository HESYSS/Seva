"use client";

import { useState, type Dispatch, type FormEvent } from "react";
import type { BattleAction, StatusEffect, Token } from "../domain/types";

const inputClass = "w-full rounded bg-neutral-800 p-2 text-sm";

function readEffect(form: HTMLFormElement, id: string): StatusEffect | null {
  const data = new FormData(form);
  const name = String(data.get("name") ?? "").trim();
  const rawRounds = String(data.get("rounds") ?? "").trim();
  const remainingRounds = rawRounds === "" ? null : Number(rawRounds);
  if (!name || name.length > 100 || remainingRounds !== null && (!Number.isInteger(remainingRounds) || remainingRounds < 0)) return null;
  return { id, name, remainingRounds };
}

export function StatusControls({ token, dispatch }: { token: Token; dispatch: Dispatch<BattleAction> }) {
  const [error, setError] = useState("");
  const effects = token.effects ?? [];
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const effect = readEffect(event.currentTarget, crypto.randomUUID());
    if (!effect) { setError("Укажите название и неотрицательный срок"); return; }
    dispatch({ type: "upsert-effect", id: token.id, effect });
    event.currentTarget.reset(); setError("");
  }
  function update(event: FormEvent<HTMLFormElement>, effectId: string) {
    event.preventDefault();
    const effect = readEffect(event.currentTarget, effectId);
    if (!effect) { setError("Проверьте название и срок эффекта"); return; }
    dispatch({ type: "upsert-effect", id: token.id, effect }); setError("");
  }

  return <details className="border-t border-neutral-700 pt-2 text-sm">
    <summary className="cursor-pointer rounded p-1 focus-visible:outline-2 focus-visible:outline-blue-400">Статусы ({effects.length})</summary>
    <div className="space-y-3 pt-2">
      {effects.map(effect => <form key={effect.id} className="space-y-2 rounded border border-neutral-700 p-2" onSubmit={event => update(event, effect.id)}>
        <label className="block">Название<input className={inputClass} name="name" defaultValue={effect.name} maxLength={100} required /></label>
        <label className="block">Раундов осталось<input className={inputClass} name="rounds" type="number" min="0" step="1" defaultValue={effect.remainingRounds ?? ""} placeholder="Без срока" /></label>
        <div className="flex gap-2"><button type="submit" className="rounded bg-neutral-700 px-2 py-1">Сохранить</button>
          <button type="button" className="rounded bg-red-900 px-2 py-1" aria-label={`Убрать ${effect.name}`} onClick={() => dispatch({ type: "remove-effect", id: token.id, effectId: effect.id })}>Убрать</button></div>
      </form>)}
      <form className="space-y-2 rounded border border-neutral-700 p-2" onSubmit={add}>
        <label className="block">Новый статус<input className={inputClass} name="name" maxLength={100} required /></label>
        <label className="block">Раундов осталось<input className={inputClass} name="rounds" type="number" min="0" step="1" placeholder="Без срока" /></label>
        <button type="submit" className="w-full rounded bg-blue-700 p-2">Добавить статус</button>
      </form>
      {error && <p role="alert" className="text-red-400">{error}</p>}
    </div>
  </details>;
}
