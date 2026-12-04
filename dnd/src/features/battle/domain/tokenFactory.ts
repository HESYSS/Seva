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
export function uniqueTokenColor(usedColors: readonly string[], preferred?: string): string {
  const used = new Set(usedColors.map(color => color.toLowerCase()));
  for (const color of [preferred, ...colors]) if (color && !used.has(color.toLowerCase())) return color;
  // Continue around the colour wheel after the familiar palette is occupied.
  for (let index = 0; ; index++) {
    const hue = index * 137.508 % 360;
    const channel = (offset: number) => {
      const position = (offset + hue / 30) % 12;
      return Math.round(255 * (0.6 - 0.28 * Math.max(-1, Math.min(position - 3, 9 - position, 1)))).toString(16).padStart(2, "0");
    };
    const color = `#${channel(0)}${channel(8)}${channel(4)}`;
    if (!used.has(color)) return color;
  }
}
export function distinctTokenColors<T extends Token>(tokens: readonly T[]): T[] {
  const used: string[] = [];
  return tokens.map(token => {
    const color = uniqueTokenColor(used, token.color); used.push(color);
    return color === token.color ? token : { ...token, color };
  });
}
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
