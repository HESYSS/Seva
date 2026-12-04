import { z } from "zod";
import { database } from "@/features/battle/repository/database";
export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 400 });
  try {
    const result = await database().query<{ bytes: Buffer }>("SELECT bytes FROM portraits WHERE id=$1", [id]);
    return result.rows[0] ? new Response(new Uint8Array(result.rows[0].bytes), { headers: { "Content-Type": "image/webp", "Cache-Control": "public,max-age=31536000,immutable", "X-Content-Type-Options": "nosniff" } }) : new Response(null, { status: 404 });
  } catch { return new Response(null, { status: 503 }); }
}
