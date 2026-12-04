import type { BattleState, JournalEntry, StatusEffect, TokenStats } from "./types";
import type { GridSettings } from "./grid";

export type MapVisibility = "gm" | "players";
export type BattleMapRecord = { id: string; name: string; width: number; height: number; createdAt: string; adventureId?: string; archived?: boolean; sortOrder?: number; grid?: GridSettings; gridVersion?: number };
export type { StatusEffect } from "./types";
export type { JournalEntry } from "./types";
export type CombatantSnapshot = TokenStats;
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

export type PlayerToken = Pick<SceneToken, "id" | "kind" | "label" | "x" | "y" | "color" | "image" | "effects">;
export type PlayerSceneView = {
  id: string;
  mapId: string;
  name: string;
  round: number;
  tokens: PlayerToken[];
  turnTokenId: string | null;
};

export function createScene(map: BattleMapRecord, id: string = crypto.randomUUID()): BattleScene {
  return { id, mapId: map.id, name: map.name, round: 1, version: 0, tokens: [], selectedTokenId: null,
    turnTokenId: null, viewport: { scale: 1, offsetX: 0, offsetY: 0 }, journal: [], updatedAt: new Date().toISOString() };
}

export function sceneForPlayers(scene: BattleScene): PlayerSceneView {
  const tokens = scene.tokens.filter(token => token.visibleToPlayers).map(token => ({
    id: token.id, kind: token.kind, label: token.label, x: token.x, y: token.y, color: token.color,
    ...(token.image ? { image: token.image } : {}),
    effects: token.effects.map(effect => ({ id: effect.id, name: effect.name, remainingRounds: effect.remainingRounds })),
  }));
  return { id: scene.id, mapId: scene.mapId, name: scene.name, round: scene.round, tokens,
    turnTokenId: tokens.some(token => token.id === scene.turnTokenId) ? scene.turnTokenId : null };
}
