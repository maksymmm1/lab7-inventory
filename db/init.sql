CREATE TABLE IF NOT EXISTS items (
  id          UUID PRIMARY KEY,
  name        TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  has_photo   BOOLEAN NOT NULL DEFAULT FALSE,
  photo_mime  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_items_created_at ON items (created_at DESC);