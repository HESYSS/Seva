import { rollHp } from "./hp";
import type { Token, TokenKind } from "./types";

export const tokenKinds: { kind: TokenKind; label: string }[] = [
  { kind: "hero", label: "Герой" },
  { kind: "circle", label: "Круг" },
  { kind: "square", label: "Квадрат" },
  { kind: "rhombus", label: "Ромб" },
];
const colors = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7"];
export type TokenInput = { kind: TokenKind; hpInput: string; initiativeInput: string; index: number; label?: string; image?: string };

export function createToken(input: TokenInput): Token {
  const hp = input.kind === "hero" ? null : rollHp(input.hpInput);
  const initiative = Number(input.initiativeInput);
  if (!input.initiativeInput.trim() || !Number.isFinite(initiative)) throw new Error("Неверная инициатива");
  return {
    id: crypto.randomUUID(), kind: input.kind, label: input.label ?? tokenKinds.find(k => k.kind === input.kind)?.label ?? input.kind,
    x: 100 + input.index * 30, y: 100 + input.index * 30, hp, maxHp: hp, initiative,
    color: colors[input.index % colors.length], image: input.image, createdAt: Date.now(),
  };
}
