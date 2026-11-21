import { rollHp } from "./hp";
import { rollInitiative } from "./initiative";
import type { Token, TokenKind } from "./types";

export const tokenKinds: { kind: TokenKind; label: string }[] = [
  { kind: "hero", label: "Герой" },
  { kind: "circle", label: "Круг" },
  { kind: "square", label: "Квадрат" },
  { kind: "rhombus", label: "Ромб" },
];
const colors = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7"];
export type TokenInput = { kind: TokenKind; hpInput: string; initiativeInput: string; index: number; label?: string; image?: string; random?: () => number };
export type MonsterTokenInput = { key?: string; name: string; hp: number; hpFormula?: string; initiativeModifier: number; armorClass?: number | null; resistances?: string[]; image?: string };

export function createMonsterToken(monster: MonsterTokenInput, index: number, random: () => number = Math.random): Token {
  return { ...createToken({ kind: "monster", hpInput: monster.hpFormula ?? String(monster.hp), initiativeInput: String(rollInitiative(monster.initiativeModifier, random)), index, label: monster.name, image: monster.image, random }),
    stats: { armorClass: monster.armorClass ?? null, resistances: monster.resistances ?? [], sourceKey: monster.key } };
}

export function createToken(input: TokenInput): Token {
  const hp = rollHp(input.hpInput, input.random);
  const initiative = Number(input.initiativeInput);
  if (!input.initiativeInput.trim() || !Number.isFinite(initiative)) throw new Error("Неверная инициатива");
  return {
    id: crypto.randomUUID(), kind: input.kind, label: input.label ?? tokenKinds.find(k => k.kind === input.kind)?.label ?? input.kind,
    x: 100 + input.index * 30, y: 100 + input.index * 30, hp, maxHp: hp, initiative,
    color: colors[input.index % colors.length], image: input.image, createdAt: Date.now(),
  };
}
