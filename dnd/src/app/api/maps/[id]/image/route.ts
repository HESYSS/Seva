import { getPlayerMapImage } from "@/features/battle/repository/maps";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404 });
  try {
    const image = await getPlayerMapImage(id);
    if (!image) return new Response(null, { status: 404 });
    const etag = `"${image.sha256}"`;
    if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
    return new Response(new Uint8Array(image.bytes), { headers: { "Content-Type": image.mimeType, "Content-Length": String(image.bytes.length), ETag: etag, "Cache-Control": "private, max-age=300" } });
  } catch { return new Response(null, { status: 503 }); }
}
