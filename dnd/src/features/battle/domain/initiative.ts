import type { Token } from "./types";
export function rollInitiative(modifier: number, random: () => number = Math.random): number {
  if (!Number.isFinite(modifier)) throw new Error("Неверный модификатор инициативы");
  return Math.floor(random() * 20) + 1 + modifier;
}
export function orderedTokens(tokens: readonly Token[]): Token[] { return tokens.filter(token => token.hp !== 0).sort((a, b) => b.initiative - a.initiative || a.createdAt - b.createdAt || a.id.localeCompare(b.id)); }
export function nextTurn(tokens: readonly Token[], current: string | null): string | null { const sorted = orderedTokens(tokens); return sorted.length ? sorted[(sorted.findIndex(t => t.id === current) + 1) % sorted.length].id : null; }
export function advanceTurn(tokens: readonly Token[], current: string | null): { id: string | null; wrapped: boolean } {
  const sorted = orderedTokens(tokens);
  if (!sorted.length) return { id: null, wrapped: false };
  const index = sorted.findIndex(token => token.id === current);
  return { id: sorted[(index + 1) % sorted.length].id, wrapped: index >= 0 && index === sorted.length - 1 };
}
export function advanceAfterRemoval(previous: readonly Token[], remaining: readonly Token[], current: string): { id: string | null; wrapped: boolean } {
  const order = orderedTokens(previous);
  const index = order.findIndex(token => token.id === current);
  if (index < 0) return advanceTurn(remaining, null);
  for (let step = 1; step < order.length; step++) {
    const candidate = order[(index + step) % order.length];
    if (remaining.some(token => token.id === candidate.id && token.hp !== 0)) return { id: candidate.id, wrapped: index + step >= order.length };
  }
  return { id: null, wrapped: false };
}
