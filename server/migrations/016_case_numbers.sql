-- Case numbers count per business (#1, #2, …), so one business never sees
-- how many cases others have.
ALTER TABLE cases ALTER COLUMN number DROP DEFAULT;
DROP SEQUENCE IF EXISTS cases_number_seq;
ALTER TABLE cases DROP CONSTRAINT IF EXISTS cases_number_key;
UPDATE cases c SET number = r.n FROM (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY created_at, id) AS n FROM cases
) r WHERE r.id = c.id;
CREATE UNIQUE INDEX cases_tenant_number ON cases (tenant_id, number);
