/* The NoosID canonical payload: exactly ten fields in a fixed order, signed for
   both approve and deny. The server builds it from server-authoritative values;
   the device only chooses the action and signs the resulting string. */

export const CANONICAL_VERSION = 'ng1';

export const CANONICAL_FIELDS = [
  'v',
  'tenant',
  'session',
  'order',
  'amount',
  'currency',
  'customer',
  'nonce',
  'expires',
  'action',
] as const;

export type CanonicalAction = 'approve' | 'deny';

export interface CanonicalInput {
  tenant: string;
  session: string;
  order: string;
  amountCents: number | string;
  currency: string;
  customer: string;
  nonce: string;
  expiresAt: Date | string;
}

export function canonicalString(input: CanonicalInput, action: CanonicalAction): string {
  const expires = input.expiresAt instanceof Date ? input.expiresAt.toISOString() : new Date(input.expiresAt).toISOString();
  const values: Record<(typeof CANONICAL_FIELDS)[number], string> = {
    v: CANONICAL_VERSION,
    tenant: input.tenant,
    session: input.session,
    order: input.order,
    amount: String(input.amountCents),
    currency: input.currency.toUpperCase(),
    customer: input.customer,
    nonce: input.nonce,
    expires,
    action,
  };
  return CANONICAL_FIELDS.map((k) => `${k}=${values[k].replace(/[\n=]/g, '_')}`).join('\n');
}
