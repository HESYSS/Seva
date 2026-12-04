ALTER TABLE maps ADD COLUMN grid jsonb CHECK(grid IS NULL OR jsonb_typeof(grid)='object');
ALTER TABLE maps ADD COLUMN grid_version integer NOT NULL DEFAULT 0 CHECK(grid_version >= 0);
