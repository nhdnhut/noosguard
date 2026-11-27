import type { Queryable } from '../db';
import { uuid } from '../lib/crypto';
import { publish } from '../lib/bus';

/* NoosPulse — pre-authorization velocity guard against card testing.
   Sliding windows are computed from the pulse_attempts ledger in PostgreSQL
   (a Redis sliding window is the production-scale roadmap). */

export interface PulseConfig {
  /** Distinct cards tried from one device inside the device window → BLOCK. */
  deviceDistinctCards: number;
  deviceWindowSeconds: number;
  /** Attempts on one BIN inside the BIN window → CHALLENGE (step-up via NoosID). */
  binAttempts: number;
  binWindowSeconds: number;
}

export const DEFAULT_PULSE: PulseConfig = {
  deviceDistinctCards: 4,
  deviceWindowSeconds: 600,
  binAttempts: 12,
  binWindowSeconds: 60,
};

export type PulseVerdict = 'ALLOW' | 'CHALLENGE' | 'BLOCK';

export interface PulseInput {
  cardBin: string;
  cardFingerprint: string;
  deviceRef: string;
  /** Registry status of the card, when known. */
  cardStatus?: 'OK' | 'WATCH' | 'BLOCKED';
}

export async function pulseCheck(
  q: Queryable,
  tenant: { id: string; livemode: boolean; pulse_config: Partial<PulseConfig> | null },
  input: PulseInput,
): Promise<{ verdict: PulseVerdict; reasons: string[]; stats: Record<string, number> }> {
  const tenantId = tenant.id;
  const mode = tenant.livemode;
  const cfg = { ...DEFAULT_PULSE, ...(tenant.pulse_config ?? {}) };
  const [dev] = await q.query<{ cards: string }>(
    `SELECT COUNT(DISTINCT card_fingerprint) AS cards FROM pulse_attempts
     WHERE tenant_id = $1 AND livemode = $4 AND device_ref = $2 AND created_at > NOW() - ($3 || ' seconds')::interval`,
    [tenantId, input.deviceRef, String(cfg.deviceWindowSeconds), mode],
  );
  const [bin] = await q.query<{ n: string }>(
    `SELECT COUNT(*) AS n FROM pulse_attempts
     WHERE tenant_id = $1 AND livemode = $4 AND card_bin = $2 AND created_at > NOW() - ($3 || ' seconds')::interval`,
    [tenantId, input.cardBin, String(cfg.binWindowSeconds), mode],
  );
  const [seen] = await q.query<{ n: string }>(
    `SELECT COUNT(*) AS n FROM pulse_attempts
     WHERE tenant_id = $1 AND livemode = $5 AND device_ref = $2 AND card_fingerprint = $3
       AND created_at > NOW() - ($4 || ' seconds')::interval`,
    [tenantId, input.deviceRef, input.cardFingerprint, String(cfg.deviceWindowSeconds), mode],
  );

  // Count this attempt's card if it is new for the device.
  const deviceCards = Number(dev?.cards ?? 0) + (Number(seen?.n ?? 0) === 0 ? 1 : 0);
  const binCount = Number(bin?.n ?? 0) + 1;
  const reasons: string[] = [];
  let verdict: PulseVerdict = 'ALLOW';

  if (input.cardStatus === 'BLOCKED') {
    verdict = 'BLOCK';
    reasons.push('card is on the merchant block list');
  } else if (deviceCards >= cfg.deviceDistinctCards) {
    verdict = 'BLOCK';
    reasons.push(`device tried ${deviceCards} distinct cards in ${cfg.deviceWindowSeconds}s (limit ${cfg.deviceDistinctCards})`);
  } else if (binCount >= cfg.binAttempts) {
    verdict = 'CHALLENGE';
    reasons.push(`BIN ${input.cardBin} saw ${binCount} attempts in ${cfg.binWindowSeconds}s (limit ${cfg.binAttempts})`);
  }

  await q.query(
    `INSERT INTO pulse_attempts (id, tenant_id, card_bin, card_fingerprint, device_ref, verdict, reasons, livemode)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [uuid(), tenantId, input.cardBin, input.cardFingerprint, input.deviceRef, verdict, JSON.stringify(reasons), mode],
  );
  publish(tenant, 'pulse.decision', { verdict, bin: input.cardBin, deviceRef: input.deviceRef, reasons });

  return { verdict, reasons, stats: { deviceDistinctCards: deviceCards, binAttempts: binCount } };
}
