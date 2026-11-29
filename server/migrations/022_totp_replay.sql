-- A TOTP code works once: remember the last accepted time step per user.
ALTER TABLE users ADD COLUMN totp_last_step BIGINT;
