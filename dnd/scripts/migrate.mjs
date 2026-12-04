import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import nextEnv from "@next/env";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL отсутствует");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  for (const name of (await readdir(join(process.cwd(), "db"))).filter(name => /^\d+_.+\.sql$/.test(name)).sort()) {
    await client.query("BEGIN");
    try {
      const applied = await client.query("SELECT 1 FROM schema_migrations WHERE name = $1", [name]);
      if (applied.rowCount === 0) {
        await client.query(await readFile(join(process.cwd(), "db", name), "utf8"));
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
        process.stdout.write(`Applied ${name}\n`);
      }
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
  }
  const bytes = await readFile(join(process.cwd(), "public", "maps", "battle.jpg"));
  const hash = createHash("sha256").update(bytes).digest("hex");
  for (const variant of ["gm", "players"]) {
    await client.query(`INSERT INTO map_images (map_id, variant, mime_type, sha256, bytes)
      VALUES ('11111111-1111-4111-8111-111111111111', $1, 'image/jpeg', $2, $3)
      ON CONFLICT (map_id, variant) DO NOTHING`, [variant, hash, bytes]);
  }
  for (const file of ["Goblin", "Kobold", "Cultist", "Ambush Drake"]) {
    const source = JSON.parse(await readFile(join(process.cwd(), "jsonDocument", `${file}.json`), "utf8"));
    const attributes = source.system?.attributes ?? source.actorData?.attributes ?? {};
    const ability = attributes.init?.ability || "dex";
    const score = source.system?.abilities?.[ability]?.value;
    const modifier = score == null ? Number(source.actorData?.attributes?.[ability]?.mod ?? 0) : Math.floor((Number(score) - 10) / 2);
    const dr = source.system?.traits?.dr?.value ?? source.actorData?.traits?.dr ?? [];
    const data = { kind: "monster", name: source.name, hp: Number(attributes.hp.max ?? attributes.hp.value), hpFormula: attributes.hp.formula ?? attributes.hp.calculation,
      initiative: modifier + Number(attributes.init?.bonus || 0), armorClass: Number(attributes.ac?.flat ?? attributes.ac?.value) || null,
      resistances: Array.isArray(dr) ? dr : String(dr).split(",").map(item => item.trim()).filter(Boolean), color: "#ef4444", image: source.img };
    for (const [scope, key] of [[null, `global:${file}`], ["33333333-3333-4333-8333-333333333333", `starter:${file}`]]) {
      await client.query("INSERT INTO library_entries(id,adventure_id,kind,data,source_json,seed_key) VALUES(gen_random_uuid(),$1,'monster',$2::jsonb,$3::jsonb,$4) ON CONFLICT(seed_key) DO NOTHING", [scope, JSON.stringify(data), JSON.stringify(source), key]);
    }
  }
} finally { await client.end(); }
