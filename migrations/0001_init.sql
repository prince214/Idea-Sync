CREATE TABLE IF NOT EXISTS ideas (
  id TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (
    status IN ('new', 'refined', 'in_progress', 'done')
  ),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  source TEXT NOT NULL CHECK (
    source IN ('youtube', 'instagram', 'github', 'facebook', 'other')
  ),
  tech_tags TEXT NOT NULL DEFAULT '[]',
  thumbnail_key TEXT,
  created_at TEXT NOT NULL,
  progress_label TEXT
);

CREATE INDEX IF NOT EXISTS idx_ideas_status ON ideas (status);
CREATE INDEX IF NOT EXISTS idx_ideas_created_at ON ideas (created_at);