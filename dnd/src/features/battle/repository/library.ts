import { randomUUID } from "node:crypto";
import { database } from "./database";
import type { LibraryData, LibraryEntry } from "../domain/library";
type Row = { id: string; adventure_id: string | null; data: LibraryData; created_at: Date };
const convert = (row: Row): LibraryEntry => ({ ...row.data, id: row.id, adventureId: row.adventure_id, createdAt: row.created_at.toISOString() });
async function verifyPortrait(adventureId: string | null, data: LibraryData) {
  if (!data.image?.startsWith("/api/portraits/")) return;
  const portraitId = data.image.split("/").at(-1);
  if (!(await database().query("SELECT id FROM portraits WHERE id=$1 AND adventure_id IS NOT DISTINCT FROM $2::uuid", [portraitId, adventureId])).rowCount) throw new Error("Портрет не найден в этой библиотеке");
}
export async function listLibrary(adventureId: string | null): Promise<LibraryEntry[]> {
  return (await database().query<Row>("SELECT * FROM library_entries WHERE adventure_id IS NOT DISTINCT FROM $1::uuid ORDER BY created_at,id", [adventureId])).rows.map(convert);
}
export async function createEntry(adventureId: string | null, data: LibraryData, source: unknown = null): Promise<LibraryEntry> {
  await verifyPortrait(adventureId, data);
  const result = await database().query<Row>("INSERT INTO library_entries (id,adventure_id,kind,data,source_json) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb) RETURNING *", [randomUUID(), adventureId, data.kind, JSON.stringify(data), JSON.stringify(source)]);
  return convert(result.rows[0]);
}
export async function updateEntry(adventureId: string | null, id: string, data: LibraryData, source?: unknown): Promise<LibraryEntry | null> {
  await verifyPortrait(adventureId, data);
  const result = await database().query<Row>("UPDATE library_entries SET kind=$3,data=$4::jsonb,source_json=CASE WHEN $5::boolean THEN $6::jsonb ELSE source_json END WHERE id=$1 AND adventure_id IS NOT DISTINCT FROM $2::uuid RETURNING *", [id, adventureId, data.kind, JSON.stringify(data), source !== undefined, JSON.stringify(source ?? null)]);
  return result.rows[0] ? convert(result.rows[0]) : null;
}

export async function copyFromLibrary(adventureId: string, ids: string[]): Promise<LibraryEntry[]> {
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    if (!(await client.query("SELECT id FROM adventures WHERE id=$1 FOR UPDATE", [adventureId])).rowCount) throw new Error("Приключение не найдено");
    const originals = await client.query<Row & { source_json: unknown }>("SELECT * FROM library_entries WHERE adventure_id IS NULL AND id=ANY($1::uuid[]) FOR SHARE", [ids]);
    if (originals.rowCount !== ids.length) throw new Error("Запись общей библиотеки не найдена");
    const portraits = new Map<string, string>();
    const copied: LibraryEntry[] = [];
    for (const original of originals.rows) {
      const data = { ...original.data };
      if (data.image?.startsWith("/api/portraits/")) {
        const oldId = data.image.slice(15);
        if (!portraits.has(oldId)) {
          const newId = randomUUID();
          const image = await client.query("INSERT INTO portraits(id,adventure_id,bytes) SELECT $1,$2,bytes FROM portraits WHERE id=$3 AND adventure_id IS NULL", [newId, adventureId, oldId]);
          if (!image.rowCount) throw new Error("Портрет оригинала не найден");
          portraits.set(oldId, newId);
        }
        data.image = `/api/portraits/${portraits.get(oldId)}`;
      }
      const result = await client.query<Row>("INSERT INTO library_entries(id,adventure_id,kind,data,source_json) VALUES($1,$2,$3,$4::jsonb,$5::jsonb) RETURNING *", [randomUUID(), adventureId, data.kind, JSON.stringify(data), JSON.stringify(original.source_json)]);
      copied.push(convert(result.rows[0]));
    }
    await client.query("COMMIT"); return copied;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
