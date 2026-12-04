import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it } from "vitest";
import { createMap, getPlayerMapImage, listMaps, saveMapGrid } from "./maps";
import { DEFAULT_GRID } from "../domain/grid";
import { DEFAULT_ADVENTURE_ID } from "../domain/adventure";
import { database } from "./database";

it.skipIf(!process.env.TEST_DATABASE_URL)("stores an uploaded image as binary data and exposes its player copy", async () => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const bytes = await readFile(join(process.cwd(), "public", "maps", "battle.jpg"));
  const map = await createMap("QA карта", bytes);
  try {
    expect(map).toMatchObject({ name: "QA карта", width: 2064, height: 1538 });
    expect((await listMaps()).some(item => item.id === map.id)).toBe(true);
    const image = await getPlayerMapImage(map.id);
    expect(image?.mimeType).toBe("image/jpeg");
    expect(image?.bytes.equals(bytes)).toBe(true);
    const before = (await listMaps()).filter(item => item.id !== map.id);
    const grid = { ...DEFAULT_GRID, size: 72, offsetX: 12, opacity: 0.4 };
    const saved = await saveMapGrid(map.id, DEFAULT_ADVENTURE_ID, grid, 0);
    expect(saved.kind).toBe("saved");
    expect((await listMaps()).find(item => item.id === map.id)).toMatchObject({ grid, gridVersion: 1 });
    expect((await listMaps()).filter(item => item.id !== map.id)).toEqual(before);
    expect((await saveMapGrid(map.id, DEFAULT_ADVENTURE_ID, { ...grid, size: 80 }, 0)).kind).toBe("conflict");
    expect((await saveMapGrid(map.id, crypto.randomUUID(), grid, 1)).kind).toBe("missing");
  } finally {
    await database().query("DELETE FROM battle_scenes WHERE map_id = $1", [map.id]);
    await database().query("DELETE FROM maps WHERE id = $1", [map.id]);
    await database().end();
  }
});

it("rejects invalid map image data before inserting a map", async () => {
  await expect(createMap("Плохая карта", Buffer.from("not an image"))).rejects.toThrow();
});
