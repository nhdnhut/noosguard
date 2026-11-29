/* Sandbox scenarios: values that force an outcome, in TEST mode only, so a
   developer can exercise every branch of their integration on purpose.
   In live mode they are ordinary values and change nothing (tested). The
   signature step is never skipped: a held or allowed test payment still needs
   the browser's device signature, exactly like a real one. */

export const SANDBOX = {
  denyPrefix: 'test_deny',
  holdPrefix: 'test_hold',
  allowPrefix: 'test_allow',
  holdAmount: 1337,
} as const;

/** At session creation: `test_deny_*` customers are denied before any signature. */
export function sandboxCreate(livemode: boolean, customerRef: string): string | null {
  if (livemode) return null;
  return customerRef.startsWith(SANDBOX.denyPrefix) ? `sandbox:${SANDBOX.denyPrefix}_* customer (test mode only)` : null;
}

/** After a valid signature: force a hold, or skip the merchant's own holds and the model. */
export function sandboxDecide(livemode: boolean, customerRef: string, amountCents: number): { hold?: string; allow?: string } {
  if (livemode) return {};
  if (customerRef.startsWith(SANDBOX.holdPrefix)) return { hold: `sandbox:${SANDBOX.holdPrefix}_* customer (test mode only)` };
  if (amountCents === SANDBOX.holdAmount) return { hold: `sandbox:amount ${SANDBOX.holdAmount} (test mode only)` };
  if (customerRef.startsWith(SANDBOX.allowPrefix)) return { allow: `sandbox:${SANDBOX.allowPrefix}_* customer (test mode only)` };
  return {};
}
