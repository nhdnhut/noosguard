import { z } from 'zod';
import type { Queryable } from '../db';

/* Platform settings staff change in the admin site. Each key has a schema and
   a default; unknown keys are refused. Read often, so cached for 10 s. */

export const PLATFORM_SETTINGS = {
  /** New businesses can sign up on the dashboard. */
  signupsOpen: { schema: z.boolean(), default: true },
  /** Sign-up needs the 6-digit code sent to the email (when email is configured). */
  signupEmailCode: { schema: z.boolean(), default: true },
  /** Businesses may pick "NoosGuard's Claude" in Settings → AI. */
  platformAiForBusinesses: { schema: z.boolean(), default: true },
  /** Daily AI limit a business starts with. */
  defaultAiDailyCap: { schema: z.number().int().min(1).max(5000), default: 200 },
  /** The dashboard assistant is offered to businesses. */
  businessAssistant: { schema: z.boolean(), default: true },
  /** Questions one person may ask the dashboard assistant per day. */
  assistantPerUserDaily: { schema: z.number().int().min(1).max(500), default: 20 },
  /** Staff assistant in the admin site. */
  staffAssistant: { schema: z.boolean(), default: true },
  /** Switch to the next AI provider when the default is out of quota, expired or in maintenance. */
  aiFailover: { schema: z.boolean(), default: true },
  /** Warn when a provider has less than this share of its token quota left (percent). */
  aiQuotaWarnPct: { schema: z.number().int().min(1).max(90), default: 10 },
  /** Daily limit for the staff assistant (all staff together). */
  staffAssistantDailyCap: { schema: z.number().int().min(1).max(10000), default: 500 },
  /** Most businesses one person may own. */
  maxBusinessesPerOwner: { schema: z.number().int().min(1).max(100), default: 5 },
  /** Banner shown at the top of the dashboard (empty = none). */
  dashboardNotice: { schema: z.string().max(300), default: '' },
  /** Send the developer quickstart email when a business creates its first API key. */
  devQuickstartMail: { schema: z.boolean(), default: true },
} as const;

export type SettingKey = keyof typeof PLATFORM_SETTINGS;
export type Settings = { [K in SettingKey]: z.infer<(typeof PLATFORM_SETTINGS)[K]['schema']> };

let cache: { at: number; value: Settings } | null = null;

export async function platformSettings(q: Queryable): Promise<Settings> {
  if (cache && Date.now() - cache.at < 10_000) return cache.value;
  const rows = await q.query<{ key: string; value: unknown }>(`SELECT key, value FROM platform_settings`);
  const out = Object.fromEntries(Object.entries(PLATFORM_SETTINGS).map(([k, d]) => [k, d.default])) as Record<string, unknown>;
  for (const r of rows) {
    const def = PLATFORM_SETTINGS[r.key as SettingKey];
    if (!def) continue;
    const v = def.schema.safeParse(r.value);
    if (v.success) out[r.key] = v.data;
  }
  cache = { at: Date.now(), value: out as Settings };
  return cache.value;
}

export async function setPlatformSettings(q: Queryable, patch: Record<string, unknown>, by: string) {
  const changed: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    const def = PLATFORM_SETTINGS[k as SettingKey];
    if (!def) throw new Error(`Unknown setting ${k}`);
    const parsed = def.schema.parse(v);
    await q.query(
      `INSERT INTO platform_settings (key, value, updated_by, updated_at) VALUES ($1,$2::jsonb,$3,NOW())
       ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_by=EXCLUDED.updated_by, updated_at=NOW()`,
      [k, JSON.stringify(parsed), by],
    );
    changed[k] = parsed;
  }
  cache = null;
  return changed;
}

export const settingsSchema = z.object(
  Object.fromEntries(Object.entries(PLATFORM_SETTINGS).map(([k, d]) => [k, d.schema.optional()])) as { [K in SettingKey]: z.ZodOptional<(typeof PLATFORM_SETTINGS)[K]['schema']> },
).strict();
