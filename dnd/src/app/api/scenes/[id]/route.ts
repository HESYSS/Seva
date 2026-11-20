import { adminAccess } from "@/features/battle/repository/adminAccess";
import { getScene, saveScene } from "@/features/battle/repository/scenes";
import { sceneSchema } from "@/features/battle/domain/sceneSchema";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const denied = adminAccess(request);
  if (denied) return denied;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Неверный ID" }, { status: 400 });
  try {
    const scene = await getScene(id);
    return scene ? Response.json(scene) : Response.json({ error: "Сцена не найдена" }, { status: 404 });
  } catch { return Response.json({ error: "Не удалось загрузить сцену" }, { status: 503 }); }
}

export async function PUT(request: Request, context: Context) {
  const denied = adminAccess(request);
  if (denied) return denied;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Неверный ID" }, { status: 400 });
  let raw: unknown;
  try { raw = await request.json(); } catch { return Response.json({ error: "Неверный JSON" }, { status: 400 }); }
  const parsed = sceneSchema.safeParse(raw);
  if (!parsed.success || parsed.data.id !== id) return Response.json({ error: "Неверные данные сцены" }, { status: 400 });
  try {
    const result = await saveScene(parsed.data);
    if (result.kind === "saved") return Response.json(result.scene);
    return Response.json({ error: result.kind === "conflict" ? "Сцена была изменена; обновите её перед сохранением" : "Сцена не найдена" },
      { status: result.kind === "conflict" ? 409 : 404 });
  } catch { return Response.json({ error: "Не удалось сохранить сцену" }, { status: 503 }); }
}
