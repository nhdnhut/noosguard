import type { BrowserContext, Page } from '@playwright/test';

export const E = {
  site: process.env.E2E_SITE || 'https://site.noosguard.workers.dev',
  dash: process.env.E2E_DASH || 'https://dash.noosguard.workers.dev',
  admin: process.env.E2E_ADMIN || 'https://admin.noosguard.workers.dev',
  id: process.env.E2E_ID || 'https://id.noosguard.workers.dev',
  shop: process.env.E2E_SHOP || 'https://amazoo.noosguard.workers.dev',
  merch: process.env.E2E_MERCH || 'https://merch.noosguard.workers.dev',
  merchantEmail: process.env.E2E_MERCHANT_EMAIL || 'owner@amazoo.local',
  merchantPassword: process.env.E2E_MERCHANT_PASSWORD || '',
  staffEmail: process.env.E2E_STAFF_EMAIL || 'admin@noosguard.local',
  staffPassword: process.env.E2E_STAFF_PASSWORD || '',
  /** Lets a run confirm sign-ups of reserved test addresses (never printed). */
  runnerToken: process.env.NG_RUNNER_TOKEN || process.env.E2E_RUNNER_TOKEN || '',
  /** Everything a run creates carries this marker so it can be cleaned up afterwards. */
  run: process.env.E2E_RUN || String(Date.now()),
};

export const marker = (what: string) => `e2e-${E.run}-${what}@example.com`;

/** A platform passkey (Face ID / fingerprint stand-in) for this browser context. */
export async function virtualPasskey(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  return {
    /** Credentials created so far (to carry the same passkey into another tab). */
    credentials: async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials,
    add: async (creds: unknown[]) => {
      for (const credential of creds) await cdp.send('WebAuthn.addCredential', { authenticatorId, credential: credential as never });
    },
  };
}
