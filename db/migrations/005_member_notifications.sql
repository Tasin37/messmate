CREATE TABLE IF NOT EXISTS member_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES messes(id) ON DELETE CASCADE,
  recipient_member_id UUID NOT NULL REFERENCES mess_members(id) ON DELETE CASCADE,
  sender_user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  type VARCHAR(40) NOT NULL CHECK (type IN ('payment_reminder')),
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_member_notifications_recipient
  ON member_notifications(mess_id, recipient_member_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_member_notifications_unread
  ON member_notifications(mess_id, recipient_member_id, created_at DESC)
  WHERE read_at IS NULL;
