import { adminAccess } from "@/features/battle/repository/adminAccess";
import { archiveSummary, MAX_ARCHIVE_BYTES, readAdventureArchive, restoreAdventure } from "@/features/battle/repository/adventureArchive";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const denied = adminAccess(request); if (denied) return denied;
  if (Number(request.headers.get("content-length")) > MAX_ARCHIVE_BYTES + 1024 * 1024) return Response.json({ error: "Архив больше 50 МБ" }, { status: 413 });
  try {
    const form = await request.formData(), file = form.get("archive");
    if (!(file instanceof File) || file.size > MAX_ARCHIVE_BYTES) return Response.json({ error: "Выберите архив до 50 МБ" }, { status: 400 });
    const archive = await readAdventureArchive(Buffer.from(await file.arrayBuffer()));
    return Response.json(form.get("confirm") === "1" ? await restoreAdventure(archive) : archiveSummary(archive));
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Не удалось прочитать архив" }, { status: 400 }); }
}
