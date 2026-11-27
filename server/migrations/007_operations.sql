-- Per-business data retention (days), per mode. NULL = platform default.
ALTER TABLE tenants ADD COLUMN retention JSONB;
