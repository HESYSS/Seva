import { readFile } from "node:fs/promises";
import path from "node:path";

export type Monster = { key: string; name: string; hp: number; image?: string };
const files = ["Goblin", "Kobold", "Cultist", "Ambush Drake"] as const;
export async function getMonsters(): Promise<Monster[]> {
  const result = await Promise.all(files.map(async (key): Promise<Monster | null> => {
    try {
      const raw = await readFile(path.join(process.cwd(), "jsonDocument", `${key}.json`), "utf8");
      const data: unknown = JSON.parse(raw);
      if (!data || typeof data !== "object") return null;
      const monster = data as { name?: unknown; img?: unknown; system?: { attributes?: { hp?: { max?: unknown; value?: unknown } } }; actorData?: { attributes?: { hp?: { max?: unknown; value?: unknown } } } };
      const hp = Number(monster.system?.attributes?.hp?.max ?? monster.system?.attributes?.hp?.value ?? monster.actorData?.attributes?.hp?.max ?? monster.actorData?.attributes?.hp?.value);
      if (!Number.isFinite(hp) || hp < 0) return null;
      return { key, name: typeof monster.name === "string" ? monster.name : key, hp, image: typeof monster.img === "string" ? monster.img : undefined };
    } catch { return null; }
  }));
  return result.filter((item): item is Monster => item !== null);
}
