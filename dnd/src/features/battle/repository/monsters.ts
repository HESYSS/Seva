import { readFile } from "node:fs/promises";
import path from "node:path";

export type Monster = { key: string; name: string; hp: number; hpFormula?: string; initiativeModifier: number; armorClass: number | null; resistances: string[]; image?: string };
type Attribute = { value?: unknown; mod?: unknown; max?: unknown; calculation?: unknown };
type MonsterData = {
  name?: unknown;
  img?: unknown;
  system?: { attributes?: { hp?: { max?: unknown; value?: unknown; formula?: unknown }; ac?: { flat?: unknown; value?: unknown }; init?: { ability?: unknown; bonus?: unknown } }; abilities?: Record<string, Attribute>; traits?: { dr?: { value?: unknown } | string } };
  actorData?: { attributes?: Record<string, Attribute>; traits?: { dr?: unknown } };
};
function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
export function parseMonster(key: string, value: unknown): Monster | null {
  if (!value || typeof value !== "object") return null;
  const data = value as MonsterData;
  const hpData = data.system?.attributes?.hp ?? data.actorData?.attributes?.hp;
  const hp = finiteNumber(hpData?.max ?? hpData?.value);
  if (hp === null || hp < 0) return null;
  const rawFormula = data.system?.attributes?.hp?.formula ?? data.actorData?.attributes?.hp?.calculation;
  const hpFormula = typeof rawFormula === "string" && rawFormula.trim() ? rawFormula.trim() : undefined;
  const init = data.system?.attributes?.init;
  const abilityName = typeof init?.ability === "string" && init.ability ? init.ability : "dex";
  const abilityScore = finiteNumber(data.system?.abilities?.[abilityName]?.value);
  const legacyMod = finiteNumber(data.actorData?.attributes?.[abilityName]?.mod);
  const abilityModifier = abilityScore === null ? legacyMod ?? 0 : Math.floor((abilityScore - 10) / 2);
  const bonus = finiteNumber(init?.bonus) ?? 0;
  const armorClass = finiteNumber(data.system?.attributes?.ac?.flat ?? data.system?.attributes?.ac?.value ?? data.actorData?.attributes?.ac?.value);
  const dr = data.system?.traits?.dr;
  const rawResistances = (typeof dr === "string" ? dr : dr?.value) ?? data.actorData?.traits?.dr;
  const resistances = Array.isArray(rawResistances) ? rawResistances.filter((item): item is string => typeof item === "string" && !!item.trim())
    : typeof rawResistances === "string" ? rawResistances.split(",").map(item => item.trim()).filter(Boolean) : [];
  return {
    key,
    name: typeof data.name === "string" ? data.name : key,
    hp,
    hpFormula,
    initiativeModifier: abilityModifier + bonus,
    armorClass,
    resistances,
    image: typeof data.img === "string" ? data.img : undefined,
  };
}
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
