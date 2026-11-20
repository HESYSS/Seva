import type { Viewport } from "./types";

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 4;
export function zoomAt(view: Viewport, cursorX: number, cursorY: number, factor: number): Viewport {
  const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, view.scale * factor));
  const ratio = scale / view.scale;
  return { scale, offsetX: cursorX - (cursorX - view.offsetX) * ratio, offsetY: cursorY - (cursorY - view.offsetY) * ratio };
}
export function screenToWorld(view: Viewport, x: number, y: number) {
  return { x: (x - view.offsetX) / view.scale, y: (y - view.offsetY) / view.scale };
}
