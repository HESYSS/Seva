import { randomUUID } from "node:crypto";
import { database } from "./database";
import { monsterFromJson, normalizedName, type ImportItem } from "../domain/monsterImport";
import type { LibraryData } from "../domain/library";
export async function importMonsters(adventureId: string, items: ImportItem[]): Promise<void> {
  const prepared = items.filter(item => item.mode !== "skip").map(item => {
    try { return { ...item, data: monsterFromJson(item.fileName, item.source) }; }
    catch (error) { throw new Error(`${item.fileName}: ${error instanceof Error ? error.message : "Неверный JSON"}`); }
  });
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    if (!(await client.query("SELECT id FROM adventures WHERE id=$1 FOR UPDATE", [adventureId])).rowCount) throw new Error("Приключение не найдено");
    for (const item of prepared) {
      if (item.mode === "replace") {
        const existing = (await client.query<{ data: LibraryData }>("SELECT data FROM library_entries WHERE id=$1 AND adventure_id=$2 AND kind='monster'", [item.targetId, adventureId])).rows[0];
        if (!existing || normalizedName(existing.data.name) !== normalizedName(item.data.name)) throw new Error(`${item.fileName}: дубликат изменился, обновите предпросмотр`);
        await client.query("UPDATE library_entries SET data=$3::jsonb, source_json=$4::jsonb WHERE id=$1 AND adventure_id=$2", [item.targetId, adventureId, JSON.stringify({ ...item.data, ...(existing.data.image ? { image: existing.data.image } : {}) }), JSON.stringify(item.source)]);
      } else {
        await client.query("INSERT INTO library_entries(id,adventure_id,kind,data,source_json) VALUES($1,$2,'monster',$3::jsonb,$4::jsonb)", [randomUUID(), adventureId, JSON.stringify(item.data), JSON.stringify(item.source)]);
      }
    }
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
