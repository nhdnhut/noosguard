-- Sessions are no longer carried between console addresses: staff sign in at
-- the platform admin, businesses at the dashboard, each on its own.
DROP TABLE IF EXISTS auth_handoffs;
