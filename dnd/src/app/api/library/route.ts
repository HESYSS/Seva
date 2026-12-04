import { z } from "zod";
import { libraryDataSchema } from "@/features/battle/domain/library";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { createEntry, listLibrary, updateEntry } from "@/features/battle/repository/library";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const denied = adminAccess(request); if (denied) return denied;
  const id = null;
  try { return Response.json(await listLibrary(id)); }
  catch { return Response.json({ error: "Не удалось загрузить библиотеку" }, { status: 503 }); }
}
async function write(request: Request, update: boolean) {
  const denied = adminAccess(request); if (denied) return denied;
  const id = null;
  const raw = await request.json().catch(() => null);
  const parsed = libraryDataSchema.safeParse(raw);
  if (!parsed.success || update && !z.uuid().safeParse(raw?.id).success) return Response.json({ error: parsed.error?.issues.map(issue => `${issue.path.join(".")}: ${issue.message}`).join("; ") ?? "Неверные данные" }, { status: 400 });
  try {
    const saved = update ? await updateEntry(id, raw.id, parsed.data) : await createEntry(id, parsed.data);
    return saved ? Response.json(saved, { status: update ? 200 : 201 }) : Response.json({ error: "Запись не найдена в этом приключении" }, { status: 404 });
  } catch { return Response.json({ error: "Не удалось сохранить запись" }, { status: 503 }); }
}
export const POST = (request: Request) => write(request, false);
export const PUT = (request: Request) => write(request, true);
