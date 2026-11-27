import type { Db } from './db';
import { env } from './env';
import { hashPassword, uuid } from './lib/crypto';
import { SYSTEM } from './services/audit';
import { createTenant, issueApiKey, rotateWebhookSecret } from './services/tenants';

/* Idempotent bootstrap: the Amazoo reference merchant (sandbox tenant) and one
   console user per role. Development keys are fixed so a local Amazoo can be
   wired without copy-paste; production requires explicit values. */

const DEV_API_KEY = 'ngk_sbx_amazoo_local_development_only_key';
const DEV_WEBHOOK_SECRET = 'whsec_amazoo_local_development_only_secret';
const DEV_PASSWORD = 'NoosGuard!2026-demo';
const DEV_PUBLISHABLE_KEY = 'ngp_amazoo_local_development';
const DEV_LIVE_API_KEY = 'ngk_live_amazoo_local_development_only_key';
const DEV_LIVE_PUBLISHABLE_KEY = 'ngp_live_amazoo_local_development';

export const SEED_USERS = [
  { email: 'admin@noosguard.local', name: 'Platform Admin', role: 'PLATFORM_ADMIN' },
  { email: 'analyst@noosguard.local', name: 'FraudOps Analyst', role: 'FRAUD_ANALYST' },
  { email: 'owner@amazoo.local', name: 'Amazoo Owner', role: 'MERCHANT', membership: 'OWNER' },
  { email: 'approver@amazoo.local', name: 'Amazoo Merchant Approver', role: 'MERCHANT', membership: 'APPROVER' },
  { email: 'auditor@noosguard.local', name: 'Compliance Auditor', role: 'AUDITOR' },
] as const;

export async function seed(db: Db, log = console.log) {
  const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM tenants`);
  if (Number(n) > 0) return;

  const prod = env.mode === 'production';
  const apiKey = env.seedAmazooApiKey || (prod ? '' : DEV_API_KEY);
  const webhookSecret = env.seedAmazooWebhookSecret || (prod ? '' : DEV_WEBHOOK_SECRET);
  const password = env.seedPassword || (prod ? '' : DEV_PASSWORD);
  if (prod && (!apiKey || !webhookSecret || !password)) {
    throw new Error('Production seed requires NG_SEED_AMAZOO_API_KEY, NG_SEED_AMAZOO_WEBHOOK_SECRET and NG_SEED_PASSWORD.');
  }

  await db.tx(async (q) => {
    const tenantId = await createTenant(q, SYSTEM, {
      slug: 'amazoo',
      name: 'Amazoo (reference merchant · sandbox)',
      allowedOrigins: Array.from(new Set(['http://localhost:3000', ...env.sdkOrigins])),
      webhookUrl: env.seedAmazooWebhookUrl,
      publishableKey: process.env.NG_SEED_AMAZOO_PUBLISHABLE_KEY || (prod ? undefined : DEV_PUBLISHABLE_KEY),
    });
    await issueApiKey(q, SYSTEM, tenantId, 'Amazoo server · test (seeded)', apiKey, false);
    const liveKey = process.env.NG_SEED_AMAZOO_LIVE_API_KEY || (prod ? '' : DEV_LIVE_API_KEY);
    if (liveKey) await issueApiKey(q, SYSTEM, tenantId, 'Amazoo server · live (seeded)', liveKey, true);
    await q.query(
      `UPDATE tenants SET publishable_key_live=$2, industry='E-commerce marketplace', website='http://localhost:3000',
         plan='business', onboarding='{"profile":true,"site":true,"keys":true,"install":true,"verify":true,"protect":true}'::jsonb
       WHERE id=$1`,
      [tenantId, process.env.NG_SEED_AMAZOO_LIVE_PUBLISHABLE_KEY || DEV_LIVE_PUBLISHABLE_KEY],
    );
    await q.query(`INSERT INTO sites (id, tenant_id, name, domain, platform) VALUES ($1,$2,'Amazoo storefront','localhost:3000','amazoo')`, [
      uuid(),
      tenantId,
    ]);
    await rotateWebhookSecret(q, SYSTEM, tenantId, webhookSecret);
    for (const u of SEED_USERS) {
      const id = uuid();
      await q.query(`INSERT INTO users (id, email, name, password_hash, role) VALUES ($1,$2,$3,$4,$5)`, [
        id,
        u.email,
        u.name,
        hashPassword(password),
        u.role,
      ]);
      if ('membership' in u) {
        await q.query(`INSERT INTO tenant_members (tenant_id, user_id, role) VALUES ($1,$2,$3)`, [tenantId, id, u.membership]);
      }
    }
  });
  log(`[noosguard] seeded tenant "amazoo" and ${SEED_USERS.length} console users${prod ? '' : ` (dev password: ${DEV_PASSWORD})`}`);
}
