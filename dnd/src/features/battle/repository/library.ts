import { randomUUID } from "node:crypto";
import { database } from "./database";
import type { LibraryData, LibraryEntry } from "../domain/library";
type Row = { id: string; adventure_id: string; data: LibraryData; created_at: Date };
const convert = (row: Row): LibraryEntry => ({ ...row.data, id: row.id, adventureId: row.adventure_id, createdAt: row.created_at.toISOString() });
async function verifyPortrait(adventureId: string, data: LibraryData) {
  if (!data.image) return;
  const portraitId = data.image.split("/").at(-1);
  if (!(await database().query("SELECT id FROM portraits WHERE id=$1 AND adventure_id=$2", [portraitId, adventureId])).rowCount) throw new Error("Портрет не найден в этом приключении");
}
export async function listLibrary(adventureId: string): Promise<LibraryEntry[]> {
  return (await database().query<Row>("SELECT * FROM library_entries WHERE adventure_id=$1 ORDER BY created_at,id", [adventureId])).rows.map(convert);
}
export async function createEntry(adventureId: string, data: LibraryData, source: unknown = null): Promise<LibraryEntry> {
  await verifyPortrait(adventureId, data);
  const result = await database().query<Row>("INSERT INTO library_entries (id,adventure_id,kind,data,source_json) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb) RETURNING *", [randomUUID(), adventureId, data.kind, JSON.stringify(data), JSON.stringify(source)]);
  return convert(result.rows[0]);
}
export async function updateEntry(adventureId: string, id: string, data: LibraryData, source?: unknown): Promise<LibraryEntry | null> {
  await verifyPortrait(adventureId, data);
  const result = await database().query<Row>("UPDATE library_entries SET kind=$3,data=$4::jsonb,source_json=CASE WHEN $5::boolean THEN $6::jsonb ELSE source_json END WHERE id=$1 AND adventure_id=$2 RETURNING *", [id, adventureId, data.kind, JSON.stringify(data), source !== undefined, JSON.stringify(source ?? null)]);
  return result.rows[0] ? convert(result.rows[0]) : null;
}
