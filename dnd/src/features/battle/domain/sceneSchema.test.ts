import { expect, it } from "vitest";
import { createScene } from "./scene";
import { sceneSchema } from "./sceneSchema";

const id = "11111111-1111-4111-8111-111111111111";
const base = createScene({ id, name: "Карта", width: 100, height: 100, createdAt: new Date().toISOString() }, "22222222-2222-4222-8222-222222222222");
const token = { id: "33333333-3333-4333-8333-333333333333", kind: "monster", label: "Гоблин", x: 1, y: 2,
  hp: 5, maxHp: 5, initiative: 10, color: "#ff0000", createdAt: 1, effects: [], stats: { armorClass: 15, resistances: [] }, visibleToPlayers: true };

it("accepts a valid scene snapshot and rejects impossible HP", () => {
  expect(sceneSchema.safeParse({ ...base, tokens: [token] }).success).toBe(true);
  expect(sceneSchema.safeParse({ ...base, tokens: [{ ...token, hp: 6 }] }).success).toBe(false);
});

it("rejects duplicate combatant ids before persistence", () => {
  expect(sceneSchema.safeParse({ ...base, tokens: [token, token] }).success).toBe(false);
});
