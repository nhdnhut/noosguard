-- NoosID without an email: every account gets a short handle that, with a
-- recovery code, restores access. Email becomes optional.
ALTER TABLE noosid_users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE noosid_users ADD COLUMN handle TEXT;
UPDATE noosid_users SET handle = 'nid-' || substr(md5(id::text), 1, 8) WHERE handle IS NULL;
ALTER TABLE noosid_users ALTER COLUMN handle SET NOT NULL;
CREATE UNIQUE INDEX noosid_users_handle ON noosid_users (handle);

-- Web Push subscriptions for approval requests.
CREATE TABLE noosid_push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES noosid_users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_success_at TIMESTAMPTZ,
  failures INT NOT NULL DEFAULT 0
);
CREATE INDEX noosid_push_user ON noosid_push_subscriptions (user_id);

-- Small platform key/value store (e.g. generated VAPID keys when none are configured).
CREATE TABLE platform_kv (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
