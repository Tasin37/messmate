CREATE TABLE IF NOT EXISTS meal_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES mess_members(id) ON DELETE CASCADE,
  meal_date DATE NOT NULL,
  meal_slot_id UUID NOT NULL REFERENCES meal_slots(id) ON DELETE CASCADE,
  quantity NUMERIC(8,2) NOT NULL DEFAULT 1.00 CHECK (quantity > 0 AND quantity <= 10),
  created_by TEXT NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  updated_by TEXT NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_member_meal_plan UNIQUE (mess_id, member_id, meal_date, meal_slot_id)
);

CREATE INDEX IF NOT EXISTS idx_meal_plans_mess_date
  ON meal_plans(mess_id, meal_date, meal_slot_id);
