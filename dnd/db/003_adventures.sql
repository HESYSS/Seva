CREATE TABLE adventures (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 150),
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO adventures (id, name) VALUES ('33333333-3333-4333-8333-333333333333', 'Первое приключение');
ALTER TABLE maps ADD COLUMN adventure_id uuid NOT NULL DEFAULT '33333333-3333-4333-8333-333333333333' REFERENCES adventures(id) ON DELETE RESTRICT;
ALTER TABLE maps ADD COLUMN archived boolean NOT NULL DEFAULT false;
ALTER TABLE maps ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
CREATE INDEX maps_adventure_idx ON maps(adventure_id, sort_order, created_at);
