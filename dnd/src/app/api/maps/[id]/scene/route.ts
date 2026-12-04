import { z } from "zod";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { sceneForMap } from "@/features/battle/repository/scenes";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = adminAccess(request); if (denied) return denied;
  const { id } = await context.params;
  const adventureId = new URL(request.url).searchParams.get("adventureId");
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(adventureId).success) return Response.json({ error: "Неверная карта или приключение" }, { status: 400 });
  try {
    const scene = await sceneForMap(id, adventureId!);
    return scene ? Response.json(scene, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: "Карта не найдена в этом приключении" }, { status: 404 });
  } catch (error) { console.error("Map scene load failed", error instanceof Error ? error.message : "unknown"); return Response.json({ error: "Не удалось загрузить бой карты" }, { status: 503 }); }
}
