import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { database } from "./database";
import type { BattleMapRecord } from "../domain/scene";

type MapRow = { id: string; name: string; width: number; height: number; created_at: Date };
const toMap = (row: MapRow): BattleMapRecord => ({ id: row.id, name: row.name, width: row.width, height: row.height, createdAt: row.created_at.toISOString() });

export async function listMaps(): Promise<BattleMapRecord[]> {
  const result = await database().query<MapRow>("SELECT id, name, width, height, created_at FROM maps ORDER BY created_at, id");
  return result.rows.map(toMap);
}

export type MapImage = { bytes: Buffer; mimeType: string; sha256: string };
export async function getPlayerMapImage(id: string): Promise<MapImage | null> {
  const result = await database().query<{ bytes: Buffer; mime_type: string; sha256: string }>(
    "SELECT bytes, mime_type, sha256 FROM map_images WHERE map_id = $1 AND variant = 'players'", [id]);
  const image = result.rows[0];
  return image ? { bytes: image.bytes, mimeType: image.mime_type, sha256: image.sha256 } : null;
}

export async function createMap(name: string, bytes: Buffer): Promise<BattleMapRecord> {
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
    const result = await client.query<MapRow>("INSERT INTO maps (id, name, width, height) VALUES ($1, $2, $3, $4) RETURNING *",
      [id, trimmed, metadata.width, metadata.height]);
    for (const variant of ["gm", "players"]) {
      await client.query("INSERT INTO map_images (map_id, variant, mime_type, sha256, bytes) VALUES ($1, $2, $3, $4, $5)",
        [id, variant, mimeType, hash, bytes]);
    }
    await client.query("COMMIT");
    return toMap(result.rows[0]);
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
