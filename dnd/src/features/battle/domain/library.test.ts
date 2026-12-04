import { expect, it } from "vitest";
import { libraryDataSchema, libraryToken, missingHeroes, type LibraryEntry } from "./library";
import { distinctTokenColors, uniqueTokenColor } from "./tokenFactory";
const hero: LibraryEntry = { id: "hero-1", adventureId: "adventure-1", createdAt: "", kind: "hero", name: "Лина", hp: 24, initiative: 12, armorClass: 15, resistances: ["холод"], color: "#22c55e" };
it("creates independent hero snapshots and prevents duplicate group placement", () => {
  const token = libraryToken(hero, 0);
  token.hp = 1; token.stats!.resistances.push("огонь");
  expect(hero.hp).toBe(24); expect(hero.resistances).toEqual(["холод"]);
  expect(missingHeroes([hero], [token])).toEqual([]);
  expect(missingHeroes([hero], [])).toEqual([hero]);
});
it("rejects invalid formulas and unsafe portraits", () => {
  expect(libraryDataSchema.safeParse({ ...hero, hpFormula: "2d0" }).success).toBe(false);
  expect(libraryDataSchema.safeParse({ ...hero, image: "https://example.com/image" }).success).toBe(false);
});
it("keeps each monster instance distinct, including after deleting another token", () => {
  const monster: LibraryEntry = { ...hero, kind: "monster", color: "#ef4444" };
  const first = libraryToken(monster, 0);
  const second = libraryToken(monster, 1, [first]);
  expect(second.color).not.toBe(first.color);
  const afterRemoval = libraryToken(monster, 1, [second]);
  expect(afterRemoval.color).not.toBe(second.color);
  const tokens = [first, second];
  while (tokens.length < 500) tokens.push({ ...first, color: uniqueTokenColor(tokens.map(token => token.color), first.color) });
  expect(new Set(tokens.map(token => token.color)).size).toBe(500);
  expect(tokens.every(token => /^#[0-9a-f]{6}$/i.test(token.color))).toBe(true);
});
it("repairs duplicate colours in saved scenes without changing combat data", () => {
  const first = libraryToken(hero, 0), second = { ...first, id: "second", hp: 3 };
  const restored = distinctTokenColors([first, second]);
  expect(restored[0]).toBe(first);
  expect(restored[1].color).not.toBe(first.color);
  expect({ ...restored[1], color: second.color }).toEqual(second);
  expect(second.color).toBe(first.color);
});
