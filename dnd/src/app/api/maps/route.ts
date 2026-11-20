import { adminAccess } from "@/features/battle/repository/adminAccess";
import { createMap, listMaps } from "@/features/battle/repository/maps";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = adminAccess(request);
  if (denied) return denied;
  try { return Response.json(await listMaps()); }
  catch { return Response.json({ error: "Не удалось загрузить карты" }, { status: 503 }); }
}

export async function POST(request: Request) {
  const denied = adminAccess(request);
  if (denied) return denied;
  if (Number(request.headers.get("content-length")) > 11 * 1024 * 1024) return Response.json({ error: "Файл слишком большой" }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); } catch { return Response.json({ error: "Неверная форма" }, { status: 400 }); }
  const name = form.get("name"), file = form.get("image");
  if (typeof name !== "string" || !(file instanceof File)) return Response.json({ error: "Укажите название и изображение" }, { status: 400 });
  if (file.size > 10 * 1024 * 1024) return Response.json({ error: "Файл слишком большой" }, { status: 413 });
  try { return Response.json(await createMap(name, Buffer.from(await file.arrayBuffer())), { status: 201 }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Не удалось добавить карту" }, { status: 400 }); }
}
