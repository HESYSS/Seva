CREATE TABLE map_images (
  map_id uuid NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  variant text NOT NULL CHECK (variant IN ('gm', 'players')),
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  sha256 text NOT NULL CHECK (length(sha256) = 64),
  bytes bytea NOT NULL CHECK (octet_length(bytes) <= 10485760),
  PRIMARY KEY (map_id, variant)
);
UPDATE maps SET width = 2064, height = 1538 WHERE id = '11111111-1111-4111-8111-111111111111';
