import type { Queryable } from '../db';
import { encryptSecret, randomToken, sha256Hex, uuid } from '../lib/crypto';
import { unauthorized } from '../lib/http';
import { audit, type Actor } from './audit';
import type { Tenant } from './trust';

/* API keys are shown once and stored only as SHA-256 hashes. Publishable keys
   identify a tenant to the browser SDKs and grant nothing on their own. */

export async function tenantFromApiKey(q: Queryable, raw: string | undefined): Promise<Tenant & { keyId: string }> {
  if (!raw || !raw.startsWith('ngk_')) throw unauthorized('Missing or malformed API key.');
  const [row] = await q.query<Tenant & { key_id: string }>(
    `SELECT t.id, t.slug, t.name, t.pulse_config, k.id AS key_id
     FROM api_keys k JOIN tenants t ON t.id = k.tenant_id
     WHERE k.key_hash = $1 AND k.revoked_at IS NULL`,
    [sha256Hex(raw)],
  );
  if (!row) throw unauthorized('API key is invalid or revoked.');
  await q.query(`UPDATE api_keys SET last_used_at=NOW() WHERE id=$1`, [row.key_id]);
  return { id: row.id, slug: row.slug, name: row.name, pulse_config: row.pulse_config, keyId: row.key_id };
}

export async function tenantFromPublishableKey(q: Queryable, pk: string | undefined) {
  if (!pk || !pk.startsWith('ngp_')) throw unauthorized('Missing publishable key.');
  const [row] = await q.query<Tenant & { allowed_origins: string[] }>(
    `SELECT id, slug, name, pulse_config, allowed_origins FROM tenants WHERE publishable_key=$1`,
    [pk],
  );
  if (!row) throw unauthorized('Unknown publishable key.');
  return row;
}

export async function createTenant(
  q: Queryable,
  actor: Actor,
  input: { slug: string; name: string; allowedOrigins: string[]; webhookUrl?: string | null; publishableKey?: string },
) {
  const id = uuid();
  await q.query(
    `INSERT INTO tenants (id, slug, name, publishable_key, allowed_origins, webhook_url) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, input.slug, input.name, input.publishableKey || `ngp_${randomToken(16)}`, input.allowedOrigins, input.webhookUrl ?? null],
  );
  await audit(q, actor, 'tenant.created', { tenantId: id, target: input.slug });
  return id;
}

export async function issueApiKey(q: Queryable, actor: Actor, tenantId: string, label: string, fixedKey?: string) {
  const raw = fixedKey || `ngk_sbx_${randomToken(24)}`;
  const id = uuid();
  await q.query(
    `INSERT INTO api_keys (id, tenant_id, label, prefix, key_hash, created_by) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, tenantId, label, raw.slice(0, 12), sha256Hex(raw), actor.id],
  );
  await audit(q, actor, 'api_key.issued', { tenantId, target: raw.slice(0, 12), detail: { label } });
  return { id, key: raw, prefix: raw.slice(0, 12) };
}

export async function rotateWebhookSecret(q: Queryable, actor: Actor, tenantId: string, fixed?: string) {
  const secret = fixed || `whsec_${randomToken(24)}`;
  await q.query(`UPDATE tenants SET webhook_secret_enc=$2 WHERE id=$1`, [tenantId, encryptSecret(secret)]);
  await audit(q, actor, 'webhook.secret_rotated', { tenantId });
  return secret;
}
