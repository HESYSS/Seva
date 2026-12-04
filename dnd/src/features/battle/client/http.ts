export async function responseData<T>(response: Response): Promise<T> {
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Ошибка HTTP ${response.status}`);
  return body;
}
export const libraryBase = (adventureId: string | null) => adventureId ? `/api/adventures/${adventureId}` : "/api/library";
export const libraryUrl = (adventureId: string | null) => adventureId ? `${libraryBase(adventureId)}/library` : "/api/library";
import type { BattleMapRecord } from "../domain/scene";
import type { GridSettings } from "../domain/grid";
export async function saveGridSettings(map: BattleMapRecord, adventureId: string, grid: GridSettings): Promise<BattleMapRecord> {
  return fetch(`/api/maps/${map.id}/grid`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adventureId, grid, version: map.gridVersion ?? 0 }) }).then(responseData<BattleMapRecord>);
}
