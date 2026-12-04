import { expect, it } from "vitest";
import sharp from "sharp";
import { createAdventure } from "./adventures";
import { createEntry, copyFromLibrary, listLibrary, updateEntry } from "./library";
import { createPortrait } from "./portraits";
import { database } from "./database";
it.skipIf(!process.env.TEST_DATABASE_URL)("copies global records and portrait bytes without live references", async () => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const adventure = await createAdventure("QA copy");
  const bytes = await sharp({ create: { width: 100, height: 100, channels: 3, background: "red" } }).png().toBuffer();
  const image = await createPortrait(null, bytes, { x: 0.5, y: 0.5, zoom: 1 });
  const original = await createEntry(null, { kind: "hero", name: "Лина", hp: 24, initiative: 12, armorClass: 16, resistances: [], color: "#22c55e", image }, { original: true });
  try {
    const [copy] = await copyFromLibrary(adventure.id, [original.id]);
    expect(copy.id).not.toBe(original.id); expect(copy.image).not.toBe(original.image);
    await updateEntry(null, original.id, { ...original, hp: 100 });
    expect((await listLibrary(adventure.id))[0].hp).toBe(24);
    const assets = (await database().query("SELECT bytes FROM portraits WHERE id=ANY($1::uuid[]) ORDER BY id", [[image.slice(15), copy.image!.slice(15)]])).rows;
    expect(assets[0].bytes.equals(assets[1].bytes)).toBe(true);
    expect(await updateEntry(null, copy.id, { ...copy, hp: 50, image: undefined })).toBeNull();
    await expect(copyFromLibrary(adventure.id, [copy.id])).rejects.toThrow();
    expect((await listLibrary(adventure.id)).length).toBe(1);
  } finally {
    await database().query("DELETE FROM library_entries WHERE adventure_id=$1 OR id=$2", [adventure.id, original.id]);
    await database().query("DELETE FROM portraits WHERE adventure_id=$1 OR id=$2", [adventure.id, image.slice(15)]);
    await database().query("DELETE FROM adventures WHERE id=$1", [adventure.id]); await database().end();
  }
});
