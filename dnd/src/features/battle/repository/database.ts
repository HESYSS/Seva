import { Pool } from "pg";

let pool: Pool | undefined;
export function database(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL отсутствует. Настройте PostgreSQL по README.md.");
  return pool ??= new Pool({ connectionString, max: 10 });
}
