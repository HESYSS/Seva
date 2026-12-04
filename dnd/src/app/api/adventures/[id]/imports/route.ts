import { z } from "zod";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { importItemSchema } from "@/features/battle/domain/monsterImport";
import { importMonsters } from "@/features/battle/repository/imports";
import { listLibrary } from "@/features/battle/repository/library";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = adminAccess(request); if (denied) return denied;
  const { id } = await context.params;
  if (Number(request.headers.get("content-length")) > 10 * 1024 * 1024) return Response.json({ error: "Пакет больше 10 МБ" }, { status: 413 });
  const text = await request.text();
  if (Buffer.byteLength(text) > 10 * 1024 * 1024) return Response.json({ error: "Пакет больше 10 МБ" }, { status: 413 });
  let raw: unknown; try { raw = JSON.parse(text); } catch { return Response.json({ error: "Неверный JSON" }, { status: 400 }); }
  const parsed = z.object({ items: z.array(importItemSchema).min(1).max(20) }).safeParse(raw);
  if (!z.uuid().safeParse(id).success || !parsed.success) return Response.json({ error: "Выберите от 1 до 20 JSON файлов" }, { status: 400 });
  try { await importMonsters(id, parsed.data.items); return Response.json(await listLibrary(id)); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Ошибка импорта" }, { status: 400 }); }
}
