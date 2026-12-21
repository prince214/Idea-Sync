ALTER TABLE ideas ADD COLUMN photo_keys TEXT NOT NULL DEFAULT '[]';

UPDATE ideas
SET photo_keys = json_array(thumbnail_key)
WHERE thumbnail_key IS NOT NULL AND thumbnail_key != '';