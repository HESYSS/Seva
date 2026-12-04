import { z } from "zod";
import { adminAccess } from "@/features/battle/repository/adminAccess";
import { createAdventure, listAdventures } from "@/features/battle/repository/adventures";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const denied = adminAccess(request); if (denied) return denied;
  try { return Response.json(await listAdventures()); }
  catch { return Response.json({ error: "Не удалось загрузить приключения" }, { status: 503 }); }
}
export async function POST(request: Request) {
  const denied = adminAccess(request); if (denied) return denied;
  const parsed = z.object({ name: z.string().trim().min(1).max(150) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Укажите название от 1 до 150 символов" }, { status: 400 });
  try { return Response.json(await createAdventure(parsed.data.name), { status: 201 }); }
  catch { return Response.json({ error: "Не удалось создать приключение" }, { status: 503 }); }
}
