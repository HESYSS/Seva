CREATE TABLE library_entries (
  id uuid PRIMARY KEY,
  adventure_id uuid NOT NULL REFERENCES adventures(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK(kind IN ('hero','monster')),
  data jsonb NOT NULL,
  source_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX library_adventure_idx ON library_entries(adventure_id, created_at);
