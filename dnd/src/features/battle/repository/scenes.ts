import { database } from "./database";
import type { BattleScene } from "../domain/scene";
import { DEFAULT_SCENE_ID } from "../domain/defaultIds";

export { DEFAULT_SCENE_ID };
type Snapshot = Pick<BattleScene, "tokens" | "selectedTokenId" | "turnTokenId" | "viewport" | "journal">;
type SceneRow = { id: string; map_id: string; name: string; round: number; version: number; snapshot: Snapshot; updated_at: Date };
function toScene(row: SceneRow): BattleScene {
  return { id: row.id, mapId: row.map_id, name: row.name, round: row.round, version: row.version,
    ...row.snapshot, updatedAt: row.updated_at.toISOString() };
}
export async function getScene(id: string): Promise<BattleScene | null> {
  const result = await database().query<SceneRow>("SELECT * FROM battle_scenes WHERE id = $1", [id]);
  return result.rows[0] ? toScene(result.rows[0]) : null;
}
export type SaveResult = { kind: "saved"; scene: BattleScene } | { kind: "conflict" } | { kind: "missing" };
export async function saveScene(scene: BattleScene): Promise<SaveResult> {
  const snapshot: Snapshot = { tokens: scene.tokens, selectedTokenId: scene.selectedTokenId,
    turnTokenId: scene.turnTokenId, viewport: scene.viewport, journal: scene.journal };
  const result = await database().query<SceneRow>(`UPDATE battle_scenes
    SET map_id = $2, name = $3, round = $4, snapshot = $5::jsonb, version = version + 1, updated_at = now()
    WHERE id = $1 AND version = $6 AND map_id = $2 RETURNING *`,
    [scene.id, scene.mapId, scene.name, scene.round, JSON.stringify(snapshot), scene.version]);
  if (result.rows[0]) return { kind: "saved", scene: toScene(result.rows[0]) };
  const exists = await database().query("SELECT 1 FROM battle_scenes WHERE id = $1", [scene.id]);
  return { kind: exists.rowCount ? "conflict" : "missing" };
}

export async function sceneForMap(mapId: string, adventureId: string): Promise<BattleScene | null> {
  await database().query(`INSERT INTO battle_scenes (id, map_id, name, snapshot)
    SELECT gen_random_uuid(), id, name, '{"tokens":[],"selectedTokenId":null,"turnTokenId":null,"viewport":{"scale":1,"offsetX":0,"offsetY":0},"journal":[]}'::jsonb
    FROM maps WHERE id=$1 AND adventure_id=$2 ON CONFLICT(map_id) DO NOTHING`, [mapId, adventureId]);
  const result = await database().query<SceneRow>("SELECT s.* FROM battle_scenes s JOIN maps m ON s.map_id=m.id WHERE m.id=$1 AND m.adventure_id=$2", [mapId, adventureId]);
  return result.rows[0] ? toScene(result.rows[0]) : null;
}
