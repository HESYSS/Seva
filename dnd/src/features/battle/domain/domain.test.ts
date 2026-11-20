import { expect, it } from "vitest";
import { applyDamage, rollHp } from "./hp";
import { nextTurn, orderedTokens } from "./initiative";
import { battleReducer, initialBattleState } from "./reducer";
import { createToken, tokenKinds } from "./tokenFactory";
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
