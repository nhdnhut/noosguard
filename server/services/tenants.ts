import type { Queryable } from '../db';
import { encryptSecret, randomToken, sha256Hex, uuid } from '../lib/crypto';
import { forbidden, unauthorized } from '../lib/http';
import { audit, type Actor } from './audit';
import type { Tenant } from './trust';

/* API keys are shown once and stored only as SHA-256 hashes. Publishable keys
   identify a tenant to the browser SDKs and grant nothing on their own. */

export async function tenantFromApiKey(q: Queryable, raw: string | undefined): Promise<Tenant & { keyId: string }> {
  if (!raw || !raw.startsWith('ngk_')) throw unauthorized('Missing or malformed API key.');
  const [row] = await q.query<Omit<Tenant, 'livemode'> & { key_id: string; livemode: boolean }>(
    `SELECT t.id, t.slug, t.name, t.pulse_config, k.id AS key_id, k.livemode, (t.suspended_at IS NOT NULL) AS suspended
     FROM api_keys k JOIN tenants t ON t.id = k.tenant_id
     WHERE k.key_hash = $1 AND k.revoked_at IS NULL`,
    [sha256Hex(raw)],
  );
  if (!row) throw unauthorized('API key is invalid or revoked.');
  if ((row as { suspended?: boolean }).suspended) throw forbidden('This NoosGuard account is suspended. Contact NoosGuard support.');
  await q.query(`UPDATE api_keys SET last_used_at=NOW() WHERE id=$1`, [row.key_id]);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    pulse_config: row.pulse_config,
    livemode: row.livemode,
    keyId: row.key_id,
  };
}

/** Browser SDKs identify the tenant (and Test/Live mode) by publishable key. */
export async function tenantFromPublishableKey(q: Queryable, pk: string | undefined) {
  if (!pk || !pk.startsWith('ngp_')) throw unauthorized('Missing publishable key.');
  const [row] = await q.query<Tenant & { allowed_origins: string[] }>(
    `SELECT t.id, t.slug, t.name, t.pulse_config, (t.publishable_key_live = $1) AS livemode,
       ARRAY(SELECT DISTINCT o FROM unnest(t.allowed_origins || ARRAY(
         SELECT CASE WHEN s.domain LIKE 'http%' THEN s.domain
                     WHEN s.domain LIKE 'localhost%' OR s.domain LIKE '127.%' THEN 'http://' || s.domain
                     ELSE 'https://' || s.domain END
         FROM sites s WHERE s.tenant_id = t.id)) o) AS allowed_origins
     FROM tenants t WHERE (t.publishable_key=$1 OR t.publishable_key_live=$1) AND t.suspended_at IS NULL`,
    [pk],
  );
  if (!row) throw unauthorized('Unknown or suspended publishable key.');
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

export async function issueApiKey(
  q: Queryable,
  actor: Actor,
  tenantId: string,
  label: string,
  fixedKey?: string,
  livemode = false,
) {
  const raw = fixedKey || `ngk_${livemode ? 'live' : 'test'}_${randomToken(24)}`;
  const id = uuid();
  await q.query(
    `INSERT INTO api_keys (id, tenant_id, label, prefix, key_hash, created_by, livemode) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [id, tenantId, label, raw.slice(0, 13), sha256Hex(raw), actor.id, livemode],
  );
  await audit(q, actor, 'api_key.issued', { tenantId, target: raw.slice(0, 13), detail: { label, livemode } });
  return { id, key: raw, prefix: raw.slice(0, 13), livemode };
}

export async function rotateWebhookSecret(q: Queryable, actor: Actor, tenantId: string, fixed?: string) {
  const secret = fixed || `whsec_${randomToken(24)}`;
  await q.query(`UPDATE tenants SET webhook_secret_enc=$2 WHERE id=$1`, [tenantId, encryptSecret(secret)]);
  await audit(q, actor, 'webhook.secret_rotated', { tenantId });
  return secret;
}
