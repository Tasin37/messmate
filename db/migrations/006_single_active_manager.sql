WITH ranked_managers AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY mess_id
      ORDER BY updated_at DESC, created_at ASC, id ASC
    ) AS manager_rank
  FROM mess_members
  WHERE role = 'manager' AND status = 'active'
)
UPDATE mess_members AS member
SET role = 'member', updated_at = now()
FROM ranked_managers
WHERE member.id = ranked_managers.id
  AND ranked_managers.manager_rank > 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mess_members_single_active_manager
  ON mess_members (mess_id)
  WHERE role = 'manager' AND status = 'active';
