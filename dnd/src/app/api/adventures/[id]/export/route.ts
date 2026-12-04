import { z } from "zod";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { exportAdventure } from "@/features/battle/repository/adventureArchive";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = adminAccess(request); if (denied) return denied;
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "Неверное приключение" }, { status: 400 });
  try { return new Response(new Uint8Array(await exportAdventure(id)), { headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="adventure-${id}.dnd.json.gz"`, "Cache-Control": "no-store" } }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Ошибка экспорта" }, { status: 400 }); }
}
