import { describe, expect, it } from 'vitest';
import { facts, majorAmount, ruleSuggestion } from './services/copilot';

/* The advisory baseline (platform model trained on Sandbox Lab data) can
   inform a reviewer but must never on its own suggest rejecting a customer. */

const detail = (p: number, baseline: boolean) =>
  ({
    session: { id: 's', amount_cents: 4300, currency: 'USD', verdict: 'ALLOW', review_status: null, reasons: [], pulse_reasons: [], created_at: new Date().toISOString() },
    layers: [],
    model: { modelId: 'm', version: 'v', p, threshold: 0.8, contributions: [], shadow: [], baseline },
    history: { customer: [], card: [], device: [] },
    labels: [],
  }) as never;

describe('ruleSuggestion', () => {
  it('a business model with very high risk and no history suggests reject', () => {
    expect(ruleSuggestion(detail(0.99, false)).s).toBe('reject');
  });
  it('the advisory baseline alone only suggests verifying', () => {
    expect(ruleSuggestion(detail(0.99, true)).s).toBe('verify');
  });
});

describe('amounts handed to Claude', () => {
  it('are in normal units, so VND is not rescaled (27.000 ₫ was once explained as 270.000 VND)', () => {
    expect(majorAmount(27000, 'VND')).toBe('27000 VND');
    expect(majorAmount(32292, 'USD')).toBe('322.92 USD');
    expect(majorAmount(500, 'JPY')).toBe('500 JPY');
    expect(majorAmount(1234, 'XXZ')).toBe('12.34 XXZ');
  });
  it('the explanation facts carry the formatted amount, not raw minor units', () => {
    const f = facts(detail(0.5, false)) as Record<string, unknown>;
    expect(f.amount).toBe('43.00 USD');
    expect(f).not.toHaveProperty('amountMinor');
  });
});

describe('decision layers', () => {
  it('list a NoosPulse reason once even though the decision repeats it as pulse:<reason>', async () => {
    const { decisionLayers } = await import('./services/insight');
    const r = 'device is on the block list (3 NoosPulse blocks in 10 min)';
    const [pulse] = decisionLayers({ pulse_verdict: 'BLOCK', pulse_reasons: [r], reasons: ['pulse:' + r] } as never, null);
    expect(pulse.facts).toEqual(['BLOCK', r]);
  });
});
