UPDATE ideas SET ticket_code = '_renumber_' || id WHERE ticket_code IS NOT NULL;

UPDATE ideas
SET ticket_code = (
  SELECT 'IDEA-' || printf('%03d', 99 + numbered.row_number)
  FROM (
    SELECT
      id,
      ROW_NUMBER() OVER (ORDER BY created_at ASC, id ASC) AS row_number
    FROM ideas
  ) AS numbered
  WHERE numbered.id = ideas.id
);