import { z } from "zod";
export const gridSettingsSchema = z.object({
  visible: z.boolean(), size: z.number().int().min(8).max(500),
  offsetX: z.number().finite().min(-100000).max(100000), offsetY: z.number().finite().min(-100000).max(100000),
  color: z.string().regex(/^#[0-9a-f]{6}$/i), opacity: z.number().finite().min(0).max(1),
});
export type GridSettings = z.infer<typeof gridSettingsSchema>;
export const DEFAULT_GRID: GridSettings = { visible: true, size: 30, offsetX: 0, offsetY: 0, color: "#ffffff", opacity: 0.1 };
export function resolveGrid(value: GridSettings | undefined, defaultVisible: boolean): GridSettings {
  return value ?? { ...DEFAULT_GRID, visible: defaultVisible };
}
export function shiftGrid(grid: GridSettings, dx: number, dy: number): GridSettings {
  const offset = (value: number) => Math.round(Math.max(-100000, Math.min(100000, value)) * 100) / 100;
  return { ...grid, offsetX: offset(grid.offsetX + dx), offsetY: offset(grid.offsetY + dy) };
}
export function projectGrid(grid: GridSettings, imageWidth: number, imageHeight: number, viewWidth: number, viewHeight: number) {
  const scale = viewWidth > 0 && viewHeight > 0 ? Math.max(viewWidth / imageWidth, viewHeight / imageHeight) : 1;
  return { scale, size: Math.max(8, grid.size) * scale,
    offsetX: (viewWidth > 0 ? (viewWidth - imageWidth * scale) / 2 : 0) + grid.offsetX * scale,
    offsetY: (viewHeight > 0 ? (viewHeight - imageHeight * scale) / 2 : 0) + grid.offsetY * scale };
}
