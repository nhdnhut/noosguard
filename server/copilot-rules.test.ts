import { describe, expect, it } from 'vitest';
import { ruleSuggestion } from './services/copilot';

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
