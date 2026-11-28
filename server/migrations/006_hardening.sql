-- Security review hardening.
-- E-04: idempotency keys are scoped by Test/Live, so a test-key request can
-- never replay into (or poison) a live request with the same key.
ALTER TABLE idempotency_records ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE idempotency_records DROP CONSTRAINT idempotency_records_pkey;
ALTER TABLE idempotency_records ADD PRIMARY KEY (tenant_id, livemode, op, key);
