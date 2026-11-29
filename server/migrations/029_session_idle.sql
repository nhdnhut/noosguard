-- NoosID sessions end after 30 minutes without use (console sessions already track last_seen_at).
ALTER TABLE noosid_sessions ADD COLUMN last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
