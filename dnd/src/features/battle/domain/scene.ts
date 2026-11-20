import type { BattleState } from "./types";

export type MapVisibility = "gm" | "players";
export type BattleMapRecord = { id: string; name: string; width: number; height: number; createdAt: string };
export type StatusEffect = { id: string; name: string; remainingRounds: number | null };
export type JournalEntry = { id: string; at: string; round: number; type: "damage" | "healing" | "status" | "turn" | "round" | "note"; text: string; tokenId?: string };
export type CombatantSnapshot = { armorClass: number | null; resistances: string[]; sourceKey?: string };
export type SceneToken = BattleState["tokens"][number] & { effects: StatusEffect[]; stats: CombatantSnapshot; visibleToPlayers: boolean };
export type BattleScene = {
  id: string;
  mapId: string;
  name: string;
  round: number;
  version: number;
  tokens: SceneToken[];
  selectedTokenId: string | null;
  turnTokenId: string | null;
  viewport: BattleState["viewport"];
  journal: JournalEntry[];
  updatedAt: string;
};

export function createScene(map: BattleMapRecord, id: string = crypto.randomUUID()): BattleScene {
  return { id, mapId: map.id, name: map.name, round: 1, version: 0, tokens: [], selectedTokenId: null,
    turnTokenId: null, viewport: { scale: 1, offsetX: 0, offsetY: 0 }, journal: [], updatedAt: new Date().toISOString() };
}

export function sceneForPlayers(scene: BattleScene): BattleScene {
  return { ...scene, selectedTokenId: null, tokens: scene.tokens.filter(token => token.visibleToPlayers).map(token => ({ ...token, stats: { armorClass: null, resistances: [] } })),
    journal: [], turnTokenId: scene.tokens.some(token => token.id === scene.turnTokenId && token.visibleToPlayers) ? scene.turnTokenId : null };
}
