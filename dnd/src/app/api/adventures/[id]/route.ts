import { z } from "zod";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { updateAdventure } from "@/features/battle/repository/adventures";
export const runtime = "nodejs";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = adminAccess(request); if (denied) return denied;
  const { id } = await context.params;
  const parsed = z.object({ name: z.string().trim().min(1).max(150), archived: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!z.uuid().safeParse(id).success || !parsed.success) return Response.json({ error: "Неверные данные приключения" }, { status: 400 });
  try {
    const saved = await updateAdventure(id, parsed.data);
    return saved ? Response.json(saved) : Response.json({ error: "Приключение не найдено" }, { status: 404 });
  } catch { return Response.json({ error: "Не удалось изменить приключение" }, { status: 503 }); }
}
