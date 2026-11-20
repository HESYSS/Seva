import { timingSafeEqual } from "node:crypto";

export function adminAccess(request: Request): Response | null {
  const host = new URL(request.url).hostname;
  if ((process.env.NODE_ENV === "development" || process.env.BATTLE_LOCAL_MODE === "1") &&
    (host === "localhost" || host === "127.0.0.1" || host === "[::1]")) return null;
  const secret = process.env.BATTLE_ADMIN_TOKEN;
  if (!secret) return Response.json({ error: "BATTLE_ADMIN_TOKEN не настроен" }, { status: 503 });
  const provided = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const a = Buffer.from(secret), b = Buffer.from(provided);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ error: "Требуется доступ мастера" }, { status: 401 });
  return null;
}
