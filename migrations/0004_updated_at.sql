ALTER TABLE ideas ADD COLUMN updated_at TEXT;

UPDATE ideas SET updated_at = created_at WHERE updated_at IS NULL;