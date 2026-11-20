import { expect, it } from "vitest";
import { createScene, sceneForPlayers, type BattleMapRecord, type SceneToken } from "./scene";

const map: BattleMapRecord = { id: "map-1", name: "Гринест", width: 1920, height: 1080, createdAt: "2026-01-01T00:00:00.000Z" };

it("creates a scene linked to a stable map id with a default map name", () => {
  const scene = createScene(map, "scene-1");
  expect(scene).toMatchObject({ id: "scene-1", mapId: "map-1", name: "Гринест", round: 1, version: 0, tokens: [] });
});

it("keeps GM-only combatants, stats and journal out of a player projection", () => {
  const visible: SceneToken = { id: "visible", kind: "monster", label: "Гоблин", x: 1, y: 2, hp: 5, maxHp: 5,
    initiative: 12, color: "red", createdAt: 1, effects: [], stats: { armorClass: 15, resistances: ["огонь"] }, visibleToPlayers: true };
  const hidden = { ...visible, id: "hidden", visibleToPlayers: false };
  const scene = { ...createScene(map, "scene-1"), tokens: [visible, hidden], selectedTokenId: "hidden", turnTokenId: "hidden",
    journal: [{ id: "event-1", at: "2026-01-01T00:00:00.000Z", round: 1, type: "note" as const, text: "Секрет" }] };
  const projected = sceneForPlayers(scene);
  expect(projected.tokens.map(token => token.id)).toEqual(["visible"]);
  expect(projected.tokens[0].stats).toEqual({ armorClass: null, resistances: [] });
  expect(projected.journal).toEqual([]);
  expect(projected.turnTokenId).toBeNull();
  expect(projected.selectedTokenId).toBeNull();
});
