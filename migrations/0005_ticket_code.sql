ALTER TABLE ideas ADD COLUMN ticket_code TEXT;

UPDATE ideas
SET ticket_code = (
  SELECT 'IDEA-' || printf(
    '%03d',
    100 + numbered.row_number
  )
  FROM (
    SELECT
      id,
      ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS row_number
    FROM ideas
  ) AS numbered
  WHERE numbered.id = ideas.id
)
WHERE ticket_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ideas_ticket_code ON ideas (ticket_code);