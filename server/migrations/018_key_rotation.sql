-- Phase 9c: rotate secrets without breaking a live shop.
-- Webhook secret: after a rotation the previous secret keeps signing (as a
-- second v1 signature) until webhook_secret_prev_until, so the shop can deploy
-- the new one at its own pace. API keys: "roll" issues a new key and lets the
-- old one keep working until expires_at.
ALTER TABLE tenants ADD COLUMN webhook_secret_prev_enc TEXT;
ALTER TABLE tenants ADD COLUMN webhook_secret_prev_until TIMESTAMPTZ;
ALTER TABLE api_keys ADD COLUMN expires_at TIMESTAMPTZ;
