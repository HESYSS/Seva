import { z } from "zod";
import { gridSettingsSchema } from "@/features/battle/domain/grid";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { saveMapGrid } from "@/features/battle/repository/maps";
export const runtime = "nodejs";
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = adminAccess(request); if (denied) return denied;
  const { id } = await context.params;
  const parsed = z.object({ adventureId: z.uuid(), grid: gridSettingsSchema, version: z.number().int().nonnegative() }).safeParse(await request.json().catch(() => null));
  if (!z.uuid().safeParse(id).success || !parsed.success) return Response.json({ error: "Неверные параметры сетки" }, { status: 400 });
  try {
    const result = await saveMapGrid(id, parsed.data.adventureId, parsed.data.grid, parsed.data.version);
    if (result.kind === "saved") return Response.json(result.map);
    return Response.json({ error: result.kind === "conflict" ? "Сетка уже изменена в другом окне. Отмените настройку и обновите карту перед повторным сохранением." : "Карта не найдена в этом приключении" }, { status: result.kind === "conflict" ? 409 : 404 });
  } catch { return Response.json({ error: "Не удалось сохранить сетку. Попробуйте ещё раз." }, { status: 503 }); }
}
