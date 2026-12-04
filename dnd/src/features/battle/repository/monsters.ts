import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseMonster, type Monster } from "../domain/monsterData";
export { parseMonster, type Monster } from "../domain/monsterData";
const files = ["Goblin", "Kobold", "Cultist", "Ambush Drake"] as const;
export async function getMonsters(): Promise<Monster[]> {
  const result = await Promise.all(files.map(async (key): Promise<Monster | null> => {
    try {
      const raw = await readFile(path.join(process.cwd(), "jsonDocument", `${key}.json`), "utf8");
      return parseMonster(key, JSON.parse(raw) as unknown);
    } catch { return null; }
  }));
  return result.filter((item): item is Monster => item !== null);
}
