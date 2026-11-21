import { sceneForPlayers } from "@/features/battle/domain/scene";
import { getScene } from "@/features/battle/repository/scenes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return Response.json({ error: "Неверный ID" }, { status: 400 });
  }
  try {
    const scene = await getScene(id);
    return scene
      ? Response.json(sceneForPlayers(scene), { headers: { "Cache-Control": "no-store" } })
      : Response.json({ error: "Сцена не найдена" }, { status: 404 });
  } catch {
    return Response.json({ error: "Не удалось загрузить сцену" }, { status: 503 });
  }
}
