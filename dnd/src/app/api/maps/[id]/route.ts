import { z } from "zod";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { updateMap } from "@/features/battle/repository/maps";
export const runtime = "nodejs";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = adminAccess(request); if (denied) return denied;
  const { id } = await context.params;
  const parsed = z.object({ adventureId: z.uuid(), name: z.string().trim().min(1).max(150), archived: z.boolean(), sortOrder: z.number().int().min(-100000).max(100000) }).safeParse(await request.json().catch(() => null));
  if (!z.uuid().safeParse(id).success || !parsed.success) return Response.json({ error: "Неверные данные карты" }, { status: 400 });
  try {
    const saved = await updateMap(id, parsed.data.adventureId, parsed.data);
    return saved ? Response.json(saved) : Response.json({ error: "Карта не найдена в этом приключении" }, { status: 404 });
  } catch { return Response.json({ error: "Не удалось изменить карту" }, { status: 503 }); }
}
