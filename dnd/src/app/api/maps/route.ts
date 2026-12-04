import { adminAccess } from "@/features/battle/repository/adminAccess";
import { createMap, listMaps, reorderMaps } from "@/features/battle/repository/maps";
import { z } from "zod";
import { DEFAULT_ADVENTURE_ID } from "@/features/battle/domain/adventure";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = adminAccess(request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get("adventureId") ?? DEFAULT_ADVENTURE_ID;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "Неверное приключение" }, { status: 400 });
  try { return Response.json(await listMaps(id)); }
  catch { return Response.json({ error: "Не удалось загрузить карты" }, { status: 503 }); }
}

export async function POST(request: Request) {
  const denied = adminAccess(request);
  if (denied) return denied;
  if (Number(request.headers.get("content-length")) > 11 * 1024 * 1024) return Response.json({ error: "Файл слишком большой" }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); } catch { return Response.json({ error: "Неверная форма" }, { status: 400 }); }
  const name = form.get("name"), file = form.get("image");
  const adventureId = form.get("adventureId") ?? DEFAULT_ADVENTURE_ID;
  if (!z.uuid().safeParse(adventureId).success) return Response.json({ error: "Неверное приключение" }, { status: 400 });
  if (typeof name !== "string" || !(file instanceof File)) return Response.json({ error: "Укажите название и изображение" }, { status: 400 });
  if (file.size > 10 * 1024 * 1024) return Response.json({ error: "Файл слишком большой" }, { status: 413 });
  try { return Response.json(await createMap(name, Buffer.from(await file.arrayBuffer()), adventureId as string), { status: 201 }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Не удалось добавить карту" }, { status: 400 }); }
}

export async function PATCH(request: Request) {
  const denied = adminAccess(request); if (denied) return denied;
  const parsed = z.object({ adventureId: z.uuid(), ids: z.array(z.uuid()).max(1000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Неверный порядок карт" }, { status: 400 });
  try { await reorderMaps(parsed.data.adventureId, parsed.data.ids); return Response.json(await listMaps(parsed.data.adventureId)); }
  catch { return Response.json({ error: "Не удалось изменить порядок; обновите список" }, { status: 409 }); }
}
