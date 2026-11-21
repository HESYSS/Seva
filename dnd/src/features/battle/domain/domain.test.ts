import { expect, it } from "vitest";
import { applyDamage, applyHealing, rollHp } from "./hp";
import { advanceTurn, nextTurn, orderedTokens, rollInitiative } from "./initiative";
import { battleReducer, initialBattleState } from "./reducer";
import { createMonsterToken, createToken, tokenKinds } from "./tokenFactory";
import { getMonsters, parseMonster } from "../repository/monsters";
import { screenToWorld, zoomAt } from "./viewport";
import type { Token } from "./types";
const token = (id: string, initiative: number, createdAt = 1): Token => ({ id, initiative, createdAt, kind: "hero", label: id, x: 0, y: 0, hp: 10, maxHp: 10, color: "red" });
it("HP parses dice and clamps damage and healing", () => { expect(rollHp("2к6 + 3", () => 0)).toBe(5); expect(applyDamage(10, 15)).toBe(0); expect(applyHealing(2, 10, 20)).toBe(10); expect(() => rollHp("2d0")).toThrow(); });
it("initiative has stable order and cycles", () => { const tokens = [token("b", 12, 2), token("a", 12, 1), token("c", 8)]; expect(orderedTokens(tokens).map(t => t.id)).toEqual(["a", "b", "c"]); expect(nextTurn(tokens, "c")).toBe("a"); });
it("removes the selected token only", () => { const state = { ...initialBattleState, tokens: [token("a", 10), token("b", 5)], selectedTokenId: "a", turnTokenId: "a" }; const result = battleReducer(state, { type: "remove", id: "a" }); expect(result.tokens.map(t => t.id)).toEqual(["b"]); expect(result.selectedTokenId).toBeNull(); expect(result.turnTokenId).toBe("b"); });
it("keeps a defeated target on the map and skips its turn", () => {
  const state = { ...initialBattleState, tokens: [token("a", 10), token("b", 5)], selectedTokenId: "a", turnTokenId: "a" };
  const result = battleReducer(state, { type: "damage", id: "a", amount: 10 });
  expect(result.tokens.map(t => [t.id, t.hp])).toEqual([["a", 0], ["b", 10]]);
  expect(result.selectedTokenId).toBe("a");
  expect(result.turnTokenId).toBe("b");
  expect(orderedTokens(result.tokens).map(t => t.id)).toEqual(["b"]);
  const healed = battleReducer(result, { type: "heal", id: "a", amount: 4 });
  expect(healed.tokens[0].hp).toBe(4);
  expect(orderedTokens(healed.tokens).map(t => t.id)).toEqual(["a", "b"]);
});
it("advances rounds only after the last active turn", () => {
  const state = { ...initialBattleState, tokens: [token("a", 10), token("b", 5)] };
  const first = battleReducer(state, { type: "next-turn" });
  expect(first).toMatchObject({ turnTokenId: "a", round: 1 });
  const second = battleReducer(first, { type: "next-turn" });
  expect(second).toMatchObject({ turnTokenId: "b", round: 1 });
  expect(battleReducer(second, { type: "next-turn" })).toMatchObject({ turnTokenId: "a", round: 2 });
  expect(advanceTurn([token("a", 10)], "a")).toEqual({ id: "a", wrapped: true });
  const defeatedLast = battleReducer(second, { type: "damage", id: "b", amount: 10 });
  expect(defeatedLast).toMatchObject({ turnTokenId: "a", round: 2 });
  expect(battleReducer({ ...defeatedLast, tokens: [{ ...defeatedLast.tokens[0], hp: 0 }] }, { type: "next-turn" }).turnTokenId).toBeNull();
});
it("allows manual HP and initiative correction without deleting a token", () => {
  const state = { ...initialBattleState, tokens: [token("a", 10), token("b", 5)], turnTokenId: "a" };
  const defeated = battleReducer(state, { type: "set-hp", id: "a", hp: 0, maxHp: 12 });
  expect(defeated.tokens[0]).toMatchObject({ hp: 0, maxHp: 12 });
  expect(defeated.turnTokenId).toBe("b");
  const changed = battleReducer(defeated, { type: "set-initiative", id: "a", value: 20 });
  expect(changed.tokens[0].initiative).toBe(20);
  expect(battleReducer(changed, { type: "set-hp", id: "a", hp: -1, maxHp: 12 })).toBe(changed);
});
it("keeps status durations under manual control", () => {
  const state = { ...initialBattleState, tokens: [token("a", 10)] };
  const effect = { id: "effect-1", name: "Ослеплён", remainingRounds: 2 };
  const added = battleReducer(state, { type: "upsert-effect", id: "a", effect });
  expect(added.tokens[0].effects).toEqual([effect]);
  const advanced = battleReducer(added, { type: "next-turn" });
  expect(advanced.tokens[0].effects?.[0].remainingRounds).toBe(2);
  const edited = battleReducer(advanced, { type: "upsert-effect", id: "a", effect: { ...effect, remainingRounds: 1 } });
  expect(edited.tokens[0].effects?.[0].remainingRounds).toBe(1);
  expect(battleReducer(edited, { type: "remove-effect", id: "a", effectId: effect.id }).tokens[0].effects).toEqual([]);
});
it("records one deterministic journal event per combat action", () => {
  const state = { ...initialBattleState, tokens: [token("a", 10)], turnTokenId: "a" };
  const damage = { type: "damage" as const, id: "a", amount: 3, event: { id: "event-1", at: "2026-01-01T00:00:00.000Z" } };
  const first = battleReducer(state, damage);
  expect(first.journal).toMatchObject([{ id: "event-1", round: 1, type: "damage", tokenId: "a" }]);
  expect(battleReducer(state, damage)).toEqual(first);
  const next = battleReducer(first, { type: "next-turn", event: { id: "event-2", at: "2026-01-01T00:00:01.000Z" } });
  expect(next).toMatchObject({ round: 2, journal: [{ id: "event-1" }, { id: "event-2", round: 2, type: "round" }] });
  const defeated = battleReducer(state, { type: "damage", id: "a", amount: 10,
    event: { id: "event-3", at: "2026-01-01T00:00:02.000Z" } });
  expect(defeated.journal[0].round).toBe(1);
});
it("uses one factory for every shape with unique ids", () => {
  const tokens = tokenKinds.map((item, index) => createToken({ kind: item.kind, hpInput: "8", initiativeInput: "12", index }));
  expect(new Set(tokens.map(t => t.id)).size).toBe(4);
  expect(tokens.map(t => t.kind)).toEqual(["hero", "circle", "square", "rhombus"]);
  expect(tokens.every(t => t.hp === 8 && t.maxHp === 8)).toBe(true);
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
  const monster = parseMonster("test", { system: { attributes: { hp: { max: 8, formula: "2d8" }, ac: { flat: 13 }, init: { ability: "wis", bonus: "2" } }, abilities: { dex: { value: 8 }, wis: { value: 16 } }, traits: { dr: { value: ["poison"] } } } });
  expect(monster?.initiativeModifier).toBe(5);
  expect(monster?.hpFormula).toBe("2d8");
  expect(monster?.armorClass).toBe(13);
  expect(monster?.resistances).toEqual(["poison"]);
});
it("reads formulas and initiative modifiers from the actual monster files", async () => {
  const monsters = await getMonsters();
  expect(monsters.map(monster => [monster.key, monster.hpFormula, monster.initiativeModifier])).toEqual([
    ["Goblin", "2к6", 2], ["Kobold", "2d6 - 2", 2], ["Cultist", "2d8", 1], ["Ambush Drake", "4d6 + 8", 2],
  ]);
});
