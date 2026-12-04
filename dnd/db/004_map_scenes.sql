ALTER TABLE battle_scenes ADD CONSTRAINT battle_scenes_one_per_map UNIQUE(map_id);
INSERT INTO battle_scenes (id, map_id, name, snapshot)
SELECT gen_random_uuid(), m.id, m.name, '{"tokens":[],"selectedTokenId":null,"turnTokenId":null,"viewport":{"scale":1,"offsetX":0,"offsetY":0},"journal":[]}'::jsonb
FROM maps m WHERE NOT EXISTS (SELECT 1 FROM battle_scenes s WHERE s.map_id=m.id);
