-- Enterprise / contact inquiries from the public site, handled by platform staff.
CREATE TABLE inquiries (
  id UUID PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  company TEXT NOT NULL,
  email TEXT NOT NULL,
  industry TEXT NOT NULL,
  role TEXT NOT NULL,
  volume TEXT,
  interests TEXT[] NOT NULL DEFAULT '{}',
  requirement TEXT NOT NULL,
  message TEXT NOT NULL,
  locale TEXT,
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','CONTACTED','CLOSED')),
  note TEXT,
  handled_by UUID REFERENCES users(id) ON DELETE SET NULL,
  handled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX inquiries_status_idx ON inquiries (status, created_at DESC);
