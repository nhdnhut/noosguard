import crypto from 'node:crypto';

/* Customer data masking for people without the customers.pii permission
   (viewers, support staff). They still see the numbers and can follow one
   customer across screens through a stable pseudonym, but not who it is:
   - customer references → "cust_" + 8 hex (keyed hash, same input → same pseudonym)
   - card BIN, email domain, city → hidden
   - canonical strings (they name the customer) → removed */

const KEY = process.env.NG_SECRETS_KEY || 'noosguard-pii-pseudonym';
export const pseudonym = (v: string) => `cust_${crypto.createHmac('sha256', KEY).update(v).digest('hex').slice(0, 8)}`;

const PSEUDO = new Set(['customer_ref', 'customerRef', 'customer']);
const HIDE = new Set(['card_bin', 'cardBin', 'bin', 'customer_email_domain', 'emailDomain', 'geo_city', 'city', 'card_fingerprint', 'fingerprint']);
const DROP = new Set(['canonical']);
/** Free-text fields that may name a customer reference. */
const TEXT = new Set(['reasons', 'title', 'summary', 'points', 'note', 'body', 'detail']);

export function maskDeep(value: unknown, refs = new Map<string, string>()): unknown {
  if (Array.isArray(value)) return value.map((v) => maskDeep(v, refs));
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (DROP.has(k)) continue;
    if (PSEUDO.has(k) && typeof v === 'string') {
      const p = pseudonym(v);
      refs.set(v, p);
      out[k] = p;
    } else if (HIDE.has(k) && (typeof v === 'string' || typeof v === 'number')) out[k] = null;
    else out[k] = maskDeep(v, refs);
  }
  return out;
}

/** Replaces customer references that also appear inside text (reasons, titles). */
export function maskText(json: string, refs: Map<string, string>) {
  let s = json;
  for (const [ref, p] of refs) if (ref.length >= 4) s = s.split(JSON.stringify(ref).slice(1, -1)).join(p);
  return s;
}

export const PII_KEYS_RE = /"(customer_ref|customerRef|customer|card_bin|cardBin|customer_email_domain|emailDomain|geo_city|canonical)"/;
export { TEXT as PII_TEXT_FIELDS };
