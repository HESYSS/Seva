import type { BattleState } from "./types";
import type { SceneToken } from "./scene";
export function battleSnapshot(state: BattleState) {
  const tokens: SceneToken[] = state.tokens.map(token => {
    const enriched = token as SceneToken;
    return { ...token, effects: enriched.effects ?? [], stats: enriched.stats ?? { armorClass: null, resistances: [] }, visibleToPlayers: enriched.visibleToPlayers ?? true };
  });
  return { tokens, round: state.round, journal: state.journal, selectedTokenId: state.selectedTokenId, turnTokenId: state.turnTokenId, viewport: state.viewport };
}
export function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
}
