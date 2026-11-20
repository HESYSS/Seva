import type { Token } from "./types";
export function rollInitiative(modifier: number, random: () => number = Math.random): number {
  if (!Number.isFinite(modifier)) throw new Error("Неверный модификатор инициативы");
  return Math.floor(random() * 20) + 1 + modifier;
}
export function orderedTokens(tokens: readonly Token[]): Token[] { return [...tokens].sort((a, b) => b.initiative - a.initiative || a.createdAt - b.createdAt || a.id.localeCompare(b.id)); }
export function nextTurn(tokens: readonly Token[], current: string | null): string | null { const sorted = orderedTokens(tokens); return sorted.length ? sorted[(sorted.findIndex(t => t.id === current) + 1) % sorted.length].id : null; }
