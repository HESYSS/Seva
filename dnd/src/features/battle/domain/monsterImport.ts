import { z } from "zod";
import { libraryDataSchema, type LibraryData } from "./library";
import { parseMonster } from "./monsterData";
export const importItemSchema = z.object({ fileName: z.string().min(1).max(200), source: z.unknown(), mode: z.enum(["skip", "replace", "copy"]), targetId: z.uuid().optional() });
export type ImportItem = z.infer<typeof importItemSchema>;
export const normalizedName = (name: string) => name.normalize("NFKC").trim().toLocaleLowerCase("ru-RU");
export function monsterFromJson(fileName: string, source: unknown): LibraryData {
  if (new TextEncoder().encode(JSON.stringify(source) ?? "").length > 2 * 1024 * 1024) throw new Error("Файл больше 2 МБ");
  const monster = parseMonster(fileName.replace(/\.json$/i, ""), source);
  if (!monster) throw new Error("Не найдены system.attributes.hp или actorData.attributes.hp с числовым HP");
  const result = libraryDataSchema.safeParse({ kind: "monster", name: monster.name, hp: monster.hp, hpFormula: monster.hpFormula,
    initiative: monster.initiativeModifier, armorClass: monster.armorClass, resistances: monster.resistances, color: "#ef4444" });
  if (!result.success) throw new Error(result.error.issues.map(issue => `${issue.path.join(".")}: ${issue.message}`).join("; "));
  return result.data;
}
