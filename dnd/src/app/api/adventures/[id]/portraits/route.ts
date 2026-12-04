import { z } from "zod";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { createPortrait } from "@/features/battle/repository/portraits";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = adminAccess(request); if (denied) return denied;
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "Неверное приключение" }, { status: 400 });
  if (Number(request.headers.get("content-length")) > 6 * 1024 * 1024) return Response.json({ error: "Портрет больше 5 МБ" }, { status: 413 });
  try {
    const form = await request.formData(), file = form.get("image");
    if (!(file instanceof File) || file.size > 5 * 1024 * 1024) return Response.json({ error: "Выберите изображение до 5 МБ" }, { status: 400 });
    const image = await createPortrait(id, Buffer.from(await file.arrayBuffer()), { x: Number(form.get("x") ?? 0.5), y: Number(form.get("y") ?? 0.5), zoom: Number(form.get("zoom") ?? 1) });
    return Response.json({ image }, { status: 201 });
  } catch { return Response.json({ error: "Не удалось загрузить портрет. Используйте неподвижный JPEG, PNG или WebP до 5 МБ." }, { status: 400 }); }
}
