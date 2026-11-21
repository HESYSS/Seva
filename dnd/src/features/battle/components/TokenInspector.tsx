"use client";

import { useState, type Dispatch, type FormEvent } from "react";
import type { BattleAction, Token } from "../domain/types";
import { StatusControls } from "./StatusControls";

const damageTypes: Record<string, string> = { poison: "яд", fire: "огонь", cold: "холод", acid: "кислота", lightning: "молния", thunder: "гром", necrotic: "некротический", radiant: "излучение", psychic: "психический", force: "силовое", bludgeoning: "дробящий", piercing: "колющий", slashing: "рубящий" };
const fieldClass = "mt-1 w-full rounded bg-neutral-800 p-2";

export function TokenInspector({ token, dispatch }: { token: Token; dispatch: Dispatch<BattleAction> }) {
  const [error, setError] = useState("");
  const resistances = token.stats?.resistances.map(item => damageTypes[item.toLowerCase()] ?? item) ?? [];

  function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const hpText = String(data.get("hp") ?? ""), maxText = String(data.get("maxHp") ?? ""), initiativeText = String(data.get("initiative") ?? "");
    const hp = Number(hpText), maxHp = Number(maxText), initiative = Number(initiativeText);
    if (!hpText.trim() || !maxText.trim() || !initiativeText.trim() || !Number.isInteger(hp) || !Number.isInteger(maxHp) || hp < 0 || maxHp < 0 || hp > maxHp || !Number.isFinite(initiative)) {
      setError("Проверьте HP, максимум и инициативу"); return;
    }
    dispatch({ type: "set-hp", id: token.id, hp, maxHp });
    dispatch({ type: "set-initiative", id: token.id, value: initiative });
    setError("");
  }

  return <div className="space-y-3 border-t border-neutral-700 pt-3">
    <div><p className="font-semibold">Выбран: {token.label}</p><p className="text-sm text-neutral-300">HP {token.hp ?? "—"}/{token.maxHp ?? "—"}</p><p className="text-sm text-neutral-300">Инициатива {token.initiative}</p></div>
    <div className="text-sm text-neutral-300"><p>Защита: {token.stats?.armorClass ?? "—"}</p><p>Сопротивления: {resistances.length ? resistances.join(", ") : "нет"}</p></div>
    <details className="text-sm"><summary className="cursor-pointer rounded p-1 focus-visible:outline-2 focus-visible:outline-blue-400">Изменить характеристики</summary>
      <form className="space-y-2 pt-2" onSubmit={update}>
        <label className="block">Текущий HP<input className={fieldClass} name="hp" type="number" min="0" step="1" defaultValue={token.hp ?? ""} required /></label>
        <label className="block">Максимальный HP<input className={fieldClass} name="maxHp" type="number" min="0" step="1" defaultValue={token.maxHp ?? ""} required /></label>
        <label className="block">Инициатива<input className={fieldClass} name="initiative" type="number" step="any" defaultValue={token.initiative} required /></label>
        <button type="submit" className="w-full rounded bg-blue-700 p-2">Сохранить характеристики</button>
        {error && <p role="alert" className="text-red-400">{error}</p>}
      </form>
    </details>
    <StatusControls token={token} dispatch={dispatch} />
    <button className="rounded bg-red-800 p-2 text-sm" onClick={() => dispatch({ type: "remove", id: token.id })}>Удалить токен</button>
  </div>;
}
