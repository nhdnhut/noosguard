import type { Queryable } from '../db';
import { setPlaybook } from './ml/playbooks';

/* Merchant protection settings, in plain terms for small sellers.
   A preset sets the model's hold threshold and a new-device hold; every
   field can be overridden ("custom"). Lists are checked before the model:
   a block entry denies, an allow entry skips the merchant's own extra holds
   (model threshold, amount, new device) but never the shopper's signature. */

export type Preset = 'cautious' | 'balanced' | 'relaxed' | 'custom';
type Scope = { id: string; livemode: boolean };

export const PRESETS: Record<Exclude<Preset, 'custom'>, { threshold: number; holdNewDeviceMinutes: number | null }> = {
  cautious: { threshold: 0.6, holdNewDeviceMinutes: 60 },
  balanced: { threshold: 0.8, holdNewDeviceMinutes: null },
  relaxed: { threshold: 0.92, holdNewDeviceMinutes: null },
};

export interface Protection {
  preset: Preset;
  threshold: number;
  holdAboveCents: number | null;
  holdNewDeviceMinutes: number | null;
  autoAfterHours: number | null;
  autoAction: 'release' | 'reject' | null;
  failMode: 'open' | 'closed';
  updatedAt: string | null;
  updatedBy: string | null;
}

export async function getProtection(q: Queryable, s: Scope): Promise<Protection> {
  const [r] = await q.query<{
    preset: Preset;
    hold_above_cents: string | null;
    hold_new_device_minutes: number | null;
    auto_after_hours: number | null;
    auto_action: 'release' | 'reject' | null;
    fail_mode: 'open' | 'closed';
    updated_at: string;
    updated_by: string | null;
  }>(`SELECT * FROM tenant_protection WHERE tenant_id=$1 AND livemode=$2`, [s.id, s.livemode]);
  const [pb] = await q.query<{ params: { threshold?: number }; enabled: boolean }>(
    `SELECT params, enabled FROM ai_playbooks WHERE tenant_id=$1 AND livemode=$2 AND key='hold_high_risk'`,
    [s.id, s.livemode],
  );
  return {
    preset: r?.preset ?? 'balanced',
    threshold: pb?.params?.threshold ?? PRESETS.balanced.threshold,
    holdAboveCents: r?.hold_above_cents == null ? null : Number(r.hold_above_cents),
    holdNewDeviceMinutes: r?.hold_new_device_minutes ?? null,
    autoAfterHours: r?.auto_after_hours ?? null,
    autoAction: r?.auto_action ?? null,
    failMode: r?.fail_mode ?? 'open',
    updatedAt: r?.updated_at ?? null,
    updatedBy: r?.updated_by ?? null,
  };
}

export async function setProtection(
  q: Queryable,
  s: Scope,
  input: Partial<Omit<Protection, 'updatedAt' | 'updatedBy'>>,
  actor: { id: string | null; label: string },
) {
  const cur = await getProtection(q, s);
  const preset = input.preset ?? cur.preset;
  const base = preset !== 'custom' ? PRESETS[preset] : null;
  const next = {
    ...cur,
    ...input,
    ...(base && input.preset ? { threshold: base.threshold, holdNewDeviceMinutes: base.holdNewDeviceMinutes } : {}),
  };
  next.threshold = Math.min(0.99, Math.max(0.5, next.threshold));
  if (!next.autoAfterHours) next.autoAction = null;
  await q.query(
    `INSERT INTO tenant_protection (tenant_id, livemode, preset, hold_above_cents, hold_new_device_minutes, auto_after_hours, auto_action, fail_mode, updated_by, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
     ON CONFLICT (tenant_id, livemode) DO UPDATE SET preset=$3, hold_above_cents=$4, hold_new_device_minutes=$5,
       auto_after_hours=$6, auto_action=$7, fail_mode=$8, updated_by=$9, updated_at=NOW()`,
    [s.id, s.livemode, preset, next.holdAboveCents, next.holdNewDeviceMinutes, next.autoAfterHours, next.autoAction, next.failMode, actor.label],
  );
  await setPlaybook(q, s, 'hold_high_risk', true, { threshold: next.threshold }, actor);
  return getProtection(q, s);
}

/** Hold reasons from the merchant's own settings (amount, new device). */
export function protectionHolds(p: Protection, ctx: { amountCents: number; deviceEnrolledAt: Date | null }): string[] {
  const out: string[] = [];
  if (p.holdAboveCents != null && ctx.amountCents >= p.holdAboveCents) out.push(`settings:hold above ${p.holdAboveCents} (amount ${ctx.amountCents})`);
  if (p.holdNewDeviceMinutes && ctx.deviceEnrolledAt) {
    const age = (Date.now() - ctx.deviceEnrolledAt.getTime()) / 60000;
    if (age < p.holdNewDeviceMinutes) out.push(`settings:new device (${age.toFixed(0)} min < ${p.holdNewDeviceMinutes} min)`);
  }
  return out;
}

export type ListKind = 'customer' | 'email_domain' | 'bin' | 'card_country';

/** First block match wins over allow. BIN entries match by prefix (6–8 digits). */
export async function listMatch(
  q: Queryable,
  s: Scope,
  f: { customerRef?: string | null; emailDomain?: string | null; bin?: string | null; cardCountry?: string | null },
) {
  const rows = await q.query<{ list: 'allow' | 'block'; kind: ListKind; value: string }>(
    `SELECT list, kind, value FROM tenant_lists WHERE tenant_id=$1 AND livemode=$2 AND (
       (kind='customer' AND value=$3) OR (kind='email_domain' AND value=$4) OR
       (kind='bin' AND $5::text IS NOT NULL AND $5 LIKE value || '%') OR (kind='card_country' AND value=$6))`,
    [s.id, s.livemode, f.customerRef ?? null, f.emailDomain?.toLowerCase() ?? null, f.bin ?? null, f.cardCountry?.toUpperCase() ?? null],
  );
  return { block: rows.find((r) => r.list === 'block') ?? null, allow: rows.find((r) => r.list === 'allow') ?? null };
}
