ALTER TABLE library_entries ALTER COLUMN adventure_id DROP NOT NULL;
ALTER TABLE library_entries ADD COLUMN seed_key text UNIQUE;
ALTER TABLE portraits ALTER COLUMN adventure_id DROP NOT NULL;
CREATE INDEX library_global_idx ON library_entries(created_at,id) WHERE adventure_id IS NULL;
