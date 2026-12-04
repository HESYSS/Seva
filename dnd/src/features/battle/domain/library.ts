import { z } from "zod";
import { createMonsterToken, createToken, uniqueTokenColor } from "./tokenFactory";
import type { Token } from "./types";
import { rollHp } from "./hp";

export const libraryDataSchema = z.object({
  kind: z.enum(["hero", "monster"]), name: z.string().trim().min(1).max(150),
  hp: z.number().int().min(0).max(1000000), hpFormula: z.string().trim().max(100).optional(),
  initiative: z.number().int().min(-1000).max(1000), armorClass: z.number().int().min(0).max(1000).nullable(),
  resistances: z.array(z.string().trim().min(1).max(100)).max(50), color: z.string().regex(/^#[0-9a-f]{6}$/i),
  image: z.string().regex(/^(?:\/api\/portraits\/[0-9a-f-]{36}|https:\/\/img\.ttg\.club\/tokens\/round\/(?:goblin|kobold|cultist|ambush_drake)\.webp)$/i).optional(),
}).refine(value => { if (!value.hpFormula) return true; try { return [rollHp(value.hpFormula, () => 0), rollHp(value.hpFormula, () => 0.999999)].every(hp => Number.isSafeInteger(hp) && hp <= 1000000); } catch { return false; } }, { message: "Неверная формула HP или результат больше 1000000", path: ["hpFormula"] });
export type LibraryData = z.infer<typeof libraryDataSchema>;
export type LibraryEntry = LibraryData & { id: string; adventureId: string | null; createdAt: string };
export function libraryToken(entry: LibraryEntry, index: number, existing: readonly Token[] = []): Token {
  const token = entry.kind === "monster"
    ? createMonsterToken({ name: entry.name, hp: entry.hp, hpFormula: entry.hpFormula, initiativeModifier: entry.initiative, armorClass: entry.armorClass, resistances: entry.resistances, image: entry.image ?? "/monster-fallback.svg" }, index)
    : createToken({ kind: "hero", label: entry.name, hpInput: String(entry.hp), initiativeInput: String(entry.initiative), image: entry.image, index });
  return { ...token, color: uniqueTokenColor(existing.map(token => token.color), entry.color), stats: { armorClass: entry.armorClass, resistances: [...entry.resistances], sourceKey: `library:${entry.id}` } };
}
export function missingHeroes(entries: LibraryEntry[], tokens: Token[]): LibraryEntry[] {
  const placed = new Set(tokens.map(token => token.stats?.sourceKey));
  return entries.filter(entry => entry.kind === "hero" && !placed.has(`library:${entry.id}`));
}
