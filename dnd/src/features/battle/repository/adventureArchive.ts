import { randomUUID, createHash } from "node:crypto";
import { gzip, gunzip } from "node:zlib";
import { promisify } from "node:util";
import sharp from "sharp";
import { database } from "./database";
import { archiveSchema, remapArchive, validateArchiveLinks, type AdventureArchive } from "../domain/adventureArchive";
import { createScene, type BattleMapRecord, type BattleScene } from "../domain/scene";
import type { Adventure } from "../domain/adventure";

const compress = promisify(gzip), decompress = promisify(gunzip);
export const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 150 * 1024 * 1024;
export async function exportAdventure(id: string): Promise<Buffer> {
  const client = await database().connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const adventure = (await client.query<{ name: string }>("SELECT name FROM adventures WHERE id=$1", [id])).rows[0];
    if (!adventure) throw new Error("Приключение не найдено");
    const size = await client.query<{ total: string }>(`SELECT (
      COALESCE((SELECT sum(octet_length(i.bytes)) FROM map_images i JOIN maps m ON m.id=i.map_id WHERE m.adventure_id=$1),0) +
      COALESCE((SELECT sum(octet_length(bytes)) FROM portraits WHERE adventure_id=$1),0) +
      COALESCE((SELECT sum(octet_length(data::text)+octet_length(COALESCE(source_json::text,''))) FROM library_entries WHERE adventure_id=$1),0) +
      COALESCE((SELECT sum(octet_length(s.snapshot::text)) FROM battle_scenes s JOIN maps m ON m.id=s.map_id WHERE m.adventure_id=$1),0))::text AS total`, [id]);
    if (Number(size.rows[0].total) > 100 * 1024 * 1024) throw new Error("Приключение слишком большое для одного архива (100 МБ данных)");
    const maps = (await client.query("SELECT * FROM maps WHERE adventure_id=$1 ORDER BY sort_order,created_at,id", [id])).rows;
    const images = (await client.query("SELECT i.* FROM map_images i JOIN maps m ON m.id=i.map_id WHERE m.adventure_id=$1", [id])).rows;
    const portraits = (await client.query("SELECT id,bytes FROM portraits WHERE adventure_id=$1", [id])).rows;
    const entries = (await client.query("SELECT id,data,source_json FROM library_entries WHERE adventure_id=$1 ORDER BY created_at,id", [id])).rows;
    const scenes = (await client.query("SELECT s.* FROM battle_scenes s JOIN maps m ON m.id=s.map_id WHERE m.adventure_id=$1", [id])).rows;
    const archive: AdventureArchive = { format: "dnd-adventure", version: 1, adventure,
      maps: maps.map(map => ({ id: map.id, name: map.name, width: map.width, height: map.height, archived: map.archived, sortOrder: map.sort_order, grid: map.grid ?? undefined,
        images: images.filter(image => image.map_id === map.id).map(image => ({ variant: image.variant, mimeType: image.mime_type, base64: image.bytes.toString("base64") })) })),
      portraits: portraits.map(portrait => ({ id: portrait.id, base64: portrait.bytes.toString("base64") })),
      library: entries.map(entry => ({ id: entry.id, data: entry.data, source: entry.source_json })),
      scenes: scenes.map(scene => ({ id: scene.id, mapId: scene.map_id, name: scene.name, round: scene.round, version: scene.version, ...scene.snapshot, updatedAt: scene.updated_at.toISOString() })),
    };
    archiveSchema.parse(archive); validateArchiveLinks(archive);
    const json = Buffer.from(JSON.stringify(archive));
    if (json.length > MAX_EXPANDED_BYTES) throw new Error("Архив содержит слишком много данных");
    const bytes = await compress(json);
    if (bytes.length > MAX_ARCHIVE_BYTES) throw new Error("Архив больше 50 МБ");
    await client.query("COMMIT"); return bytes;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
export async function readAdventureArchive(bytes: Buffer): Promise<AdventureArchive> {
  if (!bytes.length || bytes.length > MAX_ARCHIVE_BYTES) throw new Error("Архив должен быть не больше 50 МБ");
  let raw: unknown;
  try { raw = JSON.parse((await decompress(bytes, { maxOutputLength: MAX_EXPANDED_BYTES })).toString("utf8")); }
  catch { throw new Error("Файл повреждён или превышает предел распаковки (150 МБ)"); }
  const parsed = archiveSchema.safeParse(raw);
  if (!parsed.success) throw new Error("Неверная структура или неподдерживаемая версия архива");
  const archive = parsed.data; validateArchiveLinks(archive);
  for (const map of archive.maps) for (const image of map.images) {
    const bytes = Buffer.from(image.base64, "base64");
    if (!bytes.length || bytes.length > 10 * 1024 * 1024) throw new Error(`Карта «${map.name}»: неверный размер изображения`);
    const metadata = await sharp(bytes, { limitInputPixels: 50_000_000 }).metadata();
    const mimeTypes: Record<string, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
    if (metadata.width !== map.width || metadata.height !== map.height || (metadata.pages ?? 1) > 1 || mimeTypes[metadata.format ?? ""] !== image.mimeType) throw new Error(`Карта «${map.name}»: изображение не соответствует описанию`);
  }
  for (const portrait of archive.portraits) {
    const bytes = Buffer.from(portrait.base64, "base64");
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw new Error("Неверный размер портрета");
    const metadata = await sharp(bytes, { limitInputPixels: 20_000_000 }).metadata();
    if (metadata.format !== "webp" || metadata.width !== 512 || metadata.height !== 512 || (metadata.pages ?? 1) > 1) throw new Error("Неверный формат портрета");
  }
  return archive;
}
export function archiveSummary(archive: AdventureArchive) {
  return { name: archive.adventure.name, maps: archive.maps.length, heroes: archive.library.filter(entry => entry.data.kind === "hero").length,
    monsters: archive.library.filter(entry => entry.data.kind === "monster").length, portraits: archive.portraits.length, scenes: archive.scenes.length };
}
export async function restoreAdventure(original: AdventureArchive): Promise<Adventure> {
  const archive = remapArchive(original), id = randomUUID(), name = `${archive.adventure.name.slice(0, 142)} (копия)`;
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query("INSERT INTO adventures(id,name) VALUES($1,$2) RETURNING created_at", [id, name]);
    for (const map of archive.maps) {
      await client.query("INSERT INTO maps(id,adventure_id,name,width,height,archived,sort_order,grid) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)", [map.id, id, map.name, map.width, map.height, map.archived, map.sortOrder, map.grid ? JSON.stringify(map.grid) : null]);
      for (const image of map.images) {
        const bytes = Buffer.from(image.base64, "base64"), hash = createHash("sha256").update(bytes).digest("hex");
        await client.query("INSERT INTO map_images(map_id,variant,mime_type,sha256,bytes) VALUES($1,$2,$3,$4,$5)", [map.id, image.variant, image.mimeType, hash, bytes]);
      }
    }
    for (const portrait of archive.portraits) await client.query("INSERT INTO portraits(id,adventure_id,bytes) VALUES($1,$2,$3)", [portrait.id, id, Buffer.from(portrait.base64, "base64")]);
    for (const entry of archive.library) await client.query("INSERT INTO library_entries(id,adventure_id,kind,data,source_json) VALUES($1,$2,$3,$4::jsonb,$5::jsonb)", [entry.id, id, entry.data.kind, JSON.stringify(entry.data), JSON.stringify(entry.source ?? null)]);
    const scenes: BattleScene[] = [...archive.scenes];
    for (const map of archive.maps) if (!scenes.some(scene => scene.mapId === map.id)) scenes.push(createScene({ ...map, createdAt: new Date().toISOString() } as BattleMapRecord));
    for (const scene of scenes) {
      const { tokens, selectedTokenId, turnTokenId, viewport, journal } = scene;
      await client.query("INSERT INTO battle_scenes(id,map_id,name,round,version,snapshot) VALUES($1,$2,$3,$4,0,$5::jsonb)", [scene.id, scene.mapId, scene.name, scene.round, JSON.stringify({ tokens, selectedTokenId, turnTokenId, viewport, journal })]);
    }
    await client.query("COMMIT");
    return { id, name, archived: false, createdAt: inserted.rows[0].created_at.toISOString() };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
