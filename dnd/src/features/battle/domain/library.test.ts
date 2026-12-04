import { expect, it } from "vitest";
import { libraryDataSchema, libraryToken, missingHeroes, type LibraryEntry } from "./library";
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
