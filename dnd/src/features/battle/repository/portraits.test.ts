import sharp from "sharp";
import { expect, it } from "vitest";
import { cropPortrait } from "./portraits";
it("creates a square webp and rejects invalid crop data", async () => {
  const bytes = await sharp({ create: { width: 800, height: 600, channels: 3, background: "red" } }).png().toBuffer();
  const result = await cropPortrait(bytes, { x: 1, y: 0, zoom: 2 });
  expect(await sharp(result).metadata()).toMatchObject({ format: "webp", width: 512, height: 512 });
  await expect(cropPortrait(bytes, { x: -1, y: 0, zoom: 1 })).rejects.toThrow();
  await expect(cropPortrait(Buffer.from("invalid"), { x: 0.5, y: 0.5, zoom: 1 })).rejects.toThrow();
});
