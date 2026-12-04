import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { database } from "./database";
import type { BattleMapRecord } from "../domain/scene";
import { DEFAULT_ADVENTURE_ID } from "../domain/adventure";
import type { GridSettings } from "../domain/grid";

type MapRow = { id: string; name: string; width: number; height: number; created_at: Date; adventure_id: string; archived: boolean; sort_order: number; grid: GridSettings | null; grid_version: number };
const toMap = (row: MapRow): BattleMapRecord => ({ id: row.id, name: row.name, width: row.width, height: row.height, createdAt: row.created_at.toISOString(), adventureId: row.adventure_id, archived: row.archived, sortOrder: row.sort_order, grid: row.grid ?? undefined, gridVersion: row.grid_version });

export async function listMaps(adventureId = DEFAULT_ADVENTURE_ID): Promise<BattleMapRecord[]> {
  const result = await database().query<MapRow>("SELECT * FROM maps WHERE adventure_id=$1 ORDER BY sort_order, created_at, id", [adventureId]);
  return result.rows.map(toMap);
}

export type MapImage = { bytes: Buffer; mimeType: string; sha256: string };
export async function getPlayerMapImage(id: string): Promise<MapImage | null> {
  const result = await database().query<{ bytes: Buffer; mime_type: string; sha256: string }>(
    "SELECT bytes, mime_type, sha256 FROM map_images WHERE map_id = $1 AND variant = 'players'", [id]);
  const image = result.rows[0];
  return image ? { bytes: image.bytes, mimeType: image.mime_type, sha256: image.sha256 } : null;
}

export async function createMap(name: string, bytes: Buffer, adventureId = DEFAULT_ADVENTURE_ID): Promise<BattleMapRecord> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 150) throw new Error("Название карты должно содержать от 1 до 150 символов");
  if (bytes.length === 0 || bytes.length > 10 * 1024 * 1024) throw new Error("Размер карты должен быть от 1 байта до 10 МБ");
  const metadata = await sharp(bytes, { limitInputPixels: 50_000_000 }).metadata();
  const mimeTypes: Record<string, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
  const mimeType = mimeTypes[metadata.format ?? ""];
  if (!mimeType || !metadata.width || !metadata.height || metadata.pages && metadata.pages > 1) throw new Error("Поддерживаются неподвижные JPEG, PNG и WebP");
  const id = randomUUID(), hash = createHash("sha256").update(bytes).digest("hex");
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<MapRow>("INSERT INTO maps (id, name, width, height, adventure_id, sort_order) VALUES ($1, $2, $3, $4, $5, COALESCE((SELECT max(sort_order)+1 FROM maps WHERE adventure_id=$5),0)) RETURNING *",
      [id, trimmed, metadata.width, metadata.height, adventureId]);
    for (const variant of ["gm", "players"]) {
      await client.query("INSERT INTO map_images (map_id, variant, mime_type, sha256, bytes) VALUES ($1, $2, $3, $4, $5)",
        [id, variant, mimeType, hash, bytes]);
    }
    await client.query(`INSERT INTO battle_scenes(id,map_id,name,snapshot) VALUES($1,$2,$3,
      '{"tokens":[],"selectedTokenId":null,"turnTokenId":null,"viewport":{"scale":1,"offsetX":0,"offsetY":0},"journal":[]}'::jsonb)`, [randomUUID(), id, trimmed]);
    await client.query("COMMIT");
    return toMap(result.rows[0]);
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function updateMap(id: string, adventureId: string, value: { name: string; archived: boolean; sortOrder: number }): Promise<BattleMapRecord | null> {
  const result = await database().query<MapRow>("UPDATE maps SET name=$3, archived=$4, sort_order=$5 WHERE id=$1 AND adventure_id=$2 RETURNING *", [id, adventureId, value.name, value.archived, value.sortOrder]);
  return result.rows[0] ? toMap(result.rows[0]) : null;
}

export async function reorderMaps(adventureId: string, ids: string[]): Promise<void> {
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    const owned = await client.query("SELECT id FROM maps WHERE adventure_id=$1 FOR UPDATE", [adventureId]);
    if (owned.rows.length !== ids.length || new Set(ids).size !== ids.length || owned.rows.some(row => !ids.includes(row.id))) throw new Error("Список карт изменился; обновите страницу");
    await client.query("UPDATE maps m SET sort_order = ordered.position::integer FROM unnest($2::uuid[]) WITH ORDINALITY AS ordered(id,position) WHERE m.id=ordered.id AND m.adventure_id=$1", [adventureId, ids]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function saveMapGrid(id: string, adventureId: string, grid: GridSettings, version: number): Promise<{ kind: "saved"; map: BattleMapRecord } | { kind: "conflict" | "missing" }> {
  const result = await database().query<MapRow>("UPDATE maps SET grid=$3::jsonb, grid_version=grid_version+1 WHERE id=$1 AND adventure_id=$2 AND grid_version=$4 RETURNING *", [id, adventureId, JSON.stringify(grid), version]);
  if (result.rows[0]) return { kind: "saved", map: toMap(result.rows[0]) };
  const exists = await database().query("SELECT id FROM maps WHERE id=$1 AND adventure_id=$2", [id, adventureId]);
  return { kind: exists.rowCount ? "conflict" : "missing" };
}
