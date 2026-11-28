/* NoosGuard server configuration. Every secret has a development default that
   refuses to boot in production. */

function str(name: string, fallback?: string): string {
  const v = process.env[name];
  if (v !== undefined && v !== '') return v;
  if (fallback !== undefined) return fallback;
  throw new Error(`Missing required environment variable ${name}`);
}

const DEV_SECRETS_KEY = '6e6f6f73677561726400000000000000000000000000000000000000000000ff';

export const env = {
  mode: str('NG_MODE', 'development') as 'development' | 'sandbox' | 'production',
  port: Number(str('PORT', '8787')),
  databaseUrl: str('NG_DATABASE_URL', 'pglite://./.data/noosguard'),
  /** 32-byte hex key for AES-256-GCM encryption of tenant webhook secrets. */
  secretsKey: str('NG_SECRETS_KEY', DEV_SECRETS_KEY),
  /** Public origin of this service (used in SDK snippets and CSP report URIs). */
  publicUrl: str('NG_PUBLIC_URL', 'http://localhost:8787'),
  /** Origins allowed to call the browser SDK endpoints (comma separated). */
  sdkOrigins: str('NG_SDK_ORIGINS', 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  /** Optional seeded credentials so docker compose can wire Amazoo automatically. */
  seedAmazooApiKey: process.env.NG_SEED_AMAZOO_API_KEY ?? '',
  seedAmazooWebhookSecret: process.env.NG_SEED_AMAZOO_WEBHOOK_SECRET ?? '',
  seedAmazooWebhookUrl: str('NG_SEED_AMAZOO_WEBHOOK_URL', 'http://localhost:3000/api/webhooks/noosguard'),
  /** Password for the demo business accounts (owner/approver of Amazoo). */
  seedPassword: process.env.NG_SEED_PASSWORD ?? '',
  /** Separate password for platform staff (admin/analyst/auditor). Never shown on the demo login page. */
  seedAdminPassword: process.env.NG_SEED_ADMIN_PASSWORD ?? '',
  aiIntervalMs: Number(str('NG_AI_INTERVAL_MS', '20000')),
  staticDir: str('NG_STATIC_DIR', './dist'),
  /** Public origin of the reference shop (Amazoo) for SDK origins and the seeded site. */
  seedAmazooOrigin: str('NG_SEED_AMAZOO_ORIGIN', 'http://localhost:3000').replace(/\/$/, ''),
  /** Judge / public demo: the login page lists the seeded demo accounts. Off unless set. */
  demoMode: (process.env.NG_DEMO_MODE ?? '') === 'true',
};

/* WebAuthn relying party for NoosID passkeys. The RP ID is the registrable
   domain passkeys are bound to; origins are where the NoosID app is served. */
export const webauthn = {
  rpName: str('NG_RP_NAME', 'NoosID'),
  rpId: str('NG_RP_ID', new URL(env.publicUrl).hostname),
  origins: str('NG_RP_ORIGINS', `${env.publicUrl},http://localhost:5173`)
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean),
};

if (env.mode === 'production' && env.secretsKey === DEV_SECRETS_KEY) {
  throw new Error('NG_SECRETS_KEY must be set to a unique 64-hex value in production.');
}
if (!/^[0-9a-f]{64}$/i.test(env.secretsKey)) {
  throw new Error('NG_SECRETS_KEY must be 64 hex characters (32 bytes).');
}
