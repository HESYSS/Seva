import { randomUUID } from "node:crypto";
import { database } from "./database";
import type { Adventure } from "../domain/adventure";

type Row = { id: string; name: string; archived: boolean; created_at: Date };
const convert = (row: Row): Adventure => ({ id: row.id, name: row.name, archived: row.archived, createdAt: row.created_at.toISOString() });
export async function listAdventures(): Promise<Adventure[]> {
  return (await database().query<Row>("SELECT * FROM adventures ORDER BY created_at, id")).rows.map(convert);
}
export async function createAdventure(name: string): Promise<Adventure> {
  const result = await database().query<Row>("INSERT INTO adventures (id, name) VALUES ($1, $2) RETURNING *", [randomUUID(), name.trim()]);
  return convert(result.rows[0]);
}
export async function updateAdventure(id: string, value: { name: string; archived: boolean }): Promise<Adventure | null> {
  const result = await database().query<Row>("UPDATE adventures SET name=$2, archived=$3 WHERE id=$1 RETURNING *", [id, value.name.trim(), value.archived]);
  return result.rows[0] ? convert(result.rows[0]) : null;
}
