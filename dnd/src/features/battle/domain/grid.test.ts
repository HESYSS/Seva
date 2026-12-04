import { expect, it } from "vitest";
import { DEFAULT_GRID, gridSettingsSchema, projectGrid, resolveGrid, shiftGrid } from "./grid";
it("keeps per-map visibility and supports precise movement without changing size", () => {
  expect(resolveGrid(undefined, false).visible).toBe(false);
  expect(resolveGrid({ ...DEFAULT_GRID, visible: true }, false).visible).toBe(true);
  expect(shiftGrid(DEFAULT_GRID, -2.5, 4)).toMatchObject({ size: 30, offsetX: -2.5, offsetY: 4 });
  expect(DEFAULT_GRID.offsetX).toBe(0);
});
it("keeps the grid anchored to the image when the viewport changes", () => {
  const grid = { ...DEFAULT_GRID, size: 100, offsetX: 20, offsetY: 30 };
  expect(projectGrid(grid, 1000, 1000, 500, 500)).toEqual({ scale: 0.5, size: 50, offsetX: 10, offsetY: 15 });
  expect(projectGrid(grid, 1000, 1000, 1000, 500)).toEqual({ scale: 1, size: 100, offsetX: 20, offsetY: -220 });
});
it("rejects unusable grid settings and caps extreme movement", () => {
  for (const patch of [{ size: 0 }, { size: 501 }, { opacity: 1.1 }, { offsetX: Infinity }, { color: "red" }]) expect(gridSettingsSchema.safeParse({ ...DEFAULT_GRID, ...patch }).success).toBe(false);
  expect(shiftGrid(DEFAULT_GRID, 200000, -200000)).toMatchObject({ offsetX: 100000, offsetY: -100000 });
});
