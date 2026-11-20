import { expect, it } from "vitest";
import { applyDamage, rollHp } from "./hp";
import { nextTurn, orderedTokens, rollInitiative } from "./initiative";
import { battleReducer, initialBattleState } from "./reducer";
import { createMonsterToken, createToken, tokenKinds } from "./tokenFactory";
import { getMonsters, parseMonster } from "../repository/monsters";
import { screenToWorld, zoomAt } from "./viewport";
import type { Token } from "./types";
const token = (id: string, initiative: number, createdAt = 1): Token => ({ id, initiative, createdAt, kind: "hero", label: id, x: 0, y: 0, hp: 10, maxHp: 10, color: "red" });
it("HP parses dice and clamps damage", () => { expect(rollHp("2к6 + 3", () => 0)).toBe(5); expect(applyDamage(10, 15)).toBe(0); expect(() => rollHp("2d0")).toThrow(); });
it("initiative has stable order and cycles", () => { const tokens = [token("b", 12, 2), token("a", 12, 1), token("c", 8)]; expect(orderedTokens(tokens).map(t => t.id)).toEqual(["a", "b", "c"]); expect(nextTurn(tokens, "c")).toBe("a"); });
it("removes the selected token only", () => { const state = { ...initialBattleState, tokens: [token("a", 10), token("b", 5)], selectedTokenId: "a", turnTokenId: "a" }; const result = battleReducer(state, { type: "remove", id: "a" }); expect(result.tokens.map(t => t.id)).toEqual(["b"]); expect(result.selectedTokenId).toBeNull(); expect(result.turnTokenId).toBe("b"); });
it("fatal damage removes only its target", () => {
  const state = { ...initialBattleState, tokens: [token("a", 10), token("b", 5)], selectedTokenId: "a", turnTokenId: "a" };
  const result = battleReducer(state, { type: "damage", id: "a", amount: 10 });
  expect(result.tokens.map(t => t.id)).toEqual(["b"]);
  expect(result.selectedTokenId).toBeNull();
  expect(result.turnTokenId).toBe("b");
});
it("uses one factory for every shape with unique ids", () => {
  const tokens = tokenKinds.map((item, index) => createToken({ kind: item.kind, hpInput: "8", initiativeInput: "12", index }));
  expect(new Set(tokens.map(t => t.id)).size).toBe(4);
  expect(tokens.map(t => t.kind)).toEqual(["hero", "circle", "square", "rhombus"]);
  expect(tokens[0].hp).toBeNull();
  expect(tokens.slice(1).every(t => t.hp === 8)).toBe(true);
});
it("zooms toward the cursor and clamps scale", () => {
  const original = { scale: 1, offsetX: 20, offsetY: 30 };
  const before = screenToWorld(original, 100, 120);
  const zoomed = zoomAt(original, 100, 120, 2);
  expect(screenToWorld(zoomed, 100, 120)).toEqual(before);
  expect(zoomAt(zoomed, 100, 120, 100).scale).toBe(4);
});
it("rolls monster HP formula and d20 initiative once at creation", () => {
  const kobold = createMonsterToken({ name: "Кобольд", hp: 5, hpFormula: "2d6 - 2", initiativeModifier: 2 }, 0, () => 0.5);
  expect(kobold.hp).toBe(6);
  expect(kobold.maxHp).toBe(6);
  expect(kobold.initiative).toBe(13);
  const goblin = createMonsterToken({ name: "Гоблин", hp: 7, hpFormula: "2к6", initiativeModifier: 2 }, 1, () => 0);
  expect(goblin.hp).toBe(2);
  expect(goblin.initiative).toBe(3);
  expect(rollInitiative(2, () => 0.999)).toBe(22);
});
it("uses an initiative ability override and numeric bonus from monster data", () => {
  const monster = parseMonster("test", { system: { attributes: { hp: { max: 8, formula: "2d8" }, init: { ability: "wis", bonus: "2" } }, abilities: { dex: { value: 8 }, wis: { value: 16 } } } });
  expect(monster?.initiativeModifier).toBe(5);
  expect(monster?.hpFormula).toBe("2d8");
});
it("reads formulas and initiative modifiers from the actual monster files", async () => {
  const monsters = await getMonsters();
  expect(monsters.map(monster => [monster.key, monster.hpFormula, monster.initiativeModifier])).toEqual([
    ["Goblin", "2к6", 2], ["Kobold", "2d6 - 2", 2], ["Cultist", "2d8", 1], ["Ambush Drake", "4d6 + 8", 2],
  ]);
});
