import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { database } from "./database";

export async function cropPortrait(bytes: Buffer, crop: { x: number; y: number; zoom: number }): Promise<Buffer> {
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw new Error("Портрет должен быть не больше 5 МБ");
  if (![crop.x, crop.y, crop.zoom].every(Number.isFinite) || crop.x < 0 || crop.x > 1 || crop.y < 0 || crop.y > 1 || crop.zoom < 1 || crop.zoom > 4) throw new Error("Неверная область портрета");
  const original = await sharp(bytes, { limitInputPixels: 20_000_000 }).metadata();
  if (!["jpeg", "png", "webp"].includes(original.format ?? "") || (original.pages ?? 1) > 1) throw new Error("Поддерживаются неподвижные JPEG, PNG и WebP");
  // Apply EXIF orientation before using the dimensions used by the browser preview.
  const oriented = await sharp(bytes, { limitInputPixels: 20_000_000 }).rotate().toBuffer();
  const meta = await sharp(oriented).metadata();
  if (!["jpeg", "png", "webp"].includes(meta.format ?? "") || !meta.width || !meta.height || meta.pages && meta.pages > 1) throw new Error("Поддерживаются неподвижные JPEG, PNG и WebP");
  const side = Math.max(1, Math.floor(Math.min(meta.width, meta.height) / crop.zoom));
  return sharp(oriented).extract({ left: Math.round((meta.width - side) * crop.x), top: Math.round((meta.height - side) * crop.y), width: side, height: side }).resize(512, 512).webp({ quality: 88 }).toBuffer();
}
export async function createPortrait(adventureId: string | null, bytes: Buffer, crop: { x: number; y: number; zoom: number }): Promise<string> {
  const output = await cropPortrait(bytes, crop), id = randomUUID();
  await database().query("INSERT INTO portraits(id,adventure_id,bytes) VALUES($1,$2,$3)", [id, adventureId, output]);
  return `/api/portraits/${id}`;
}
