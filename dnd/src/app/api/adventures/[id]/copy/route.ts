import { z } from "zod";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { copyFromLibrary } from "@/features/battle/repository/library";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = adminAccess(request); if (denied) return denied;
  const { id } = await context.params;
  const parsed = z.object({ ids: z.array(z.uuid()).min(1).max(100).refine(ids => new Set(ids).size === ids.length) }).safeParse(await request.json().catch(() => null));
  if (!z.uuid().safeParse(id).success || !parsed.success) return Response.json({ error: "Выберите записи общей библиотеки" }, { status: 400 });
  try { return Response.json(await copyFromLibrary(id, parsed.data.ids), { status: 201 }); }
  catch { return Response.json({ error: "Не удалось скопировать записи в приключение" }, { status: 400 }); }
}
