import { expect, it } from "vitest";
import { createScene } from "../domain/scene";
import { database } from "./database";
import { getScene, saveScene } from "./scenes";

it.skipIf(!process.env.TEST_DATABASE_URL)("persists a scene and rejects a stale version in PostgreSQL", async () => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const mapId = crypto.randomUUID(), sceneId = crypto.randomUUID();
  const pool = database();
  await pool.query("INSERT INTO maps (id, name, width, height) VALUES ($1, 'QA карта', 100, 100)", [mapId]);
  try {
    await pool.query("INSERT INTO battle_scenes (id, map_id, name, snapshot) VALUES ($1, $2, 'QA карта', $3::jsonb)",
      [sceneId, mapId, JSON.stringify({ tokens: [], selectedTokenId: null, turnTokenId: null, viewport: { scale: 1, offsetX: 0, offsetY: 0 }, journal: [] })]);
    const scene = await getScene(sceneId);
    expect(scene?.mapId).toBe(mapId);
    if (!scene) throw new Error("Сцена не создана");
    const saved = await saveScene({ ...scene, name: "Изменённая сцена" });
    expect(saved.kind).toBe("saved");
    expect((await getScene(sceneId))?.name).toBe("Изменённая сцена");
    expect((await getScene(sceneId))?.version).toBe(1);
    expect((await saveScene(scene)).kind).toBe("conflict");
  } finally {
    await pool.query("DELETE FROM battle_scenes WHERE id = $1", [sceneId]);
    await pool.query("DELETE FROM maps WHERE id = $1", [mapId]);
    await pool.end();
  }
});
