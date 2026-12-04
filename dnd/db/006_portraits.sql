CREATE TABLE portraits (
  id uuid PRIMARY KEY,
  adventure_id uuid NOT NULL REFERENCES adventures(id) ON DELETE RESTRICT,
  bytes bytea NOT NULL CHECK(octet_length(bytes) <= 5242880),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX portraits_adventure_idx ON portraits(adventure_id);
