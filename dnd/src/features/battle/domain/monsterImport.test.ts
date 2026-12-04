import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { monsterFromJson } from "./monsterImport";
it("imports both actual project JSON formats and validates formulas", async () => {
  for (const file of ["Goblin", "Kobold", "Cultist", "Ambush Drake"]) {
    const raw = JSON.parse(await readFile(`jsonDocument/${file}.json`, "utf8"));
    expect(monsterFromJson(`${file}.json`, raw)).toMatchObject({ kind: "monster", initiative: expect.any(Number), hpFormula: expect.any(String) });
  }
  expect(() => monsterFromJson("bad.json", {})).toThrow(/hp/);
  expect(() => monsterFromJson("bad.json", { system: { attributes: { hp: { max: 10, formula: "2d0" } } } })).toThrow(/hpFormula/);
});
