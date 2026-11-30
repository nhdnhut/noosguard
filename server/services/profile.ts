import crypto from 'node:crypto';
import type { Queryable } from '../db';
import { decryptSecret, encryptSecret, randomToken, sha256Hex, uuid } from '../lib/crypto';
import { ApiError } from '../lib/http';

/* Profiles: avatars and business logos, and one-time email codes (sign-up and
   email change).

   Images: PNG, JPEG or WebP only, recognised by their first bytes (never by the
   name or the browser's claim), at most 1 MB. SVG is refused (it can carry
   script). They are served with their real type, nosniff and a sandbox CSP.

   Codes: 6 digits, stored as a salted hash, valid 15 minutes, 5 tries, one
   use. A new code for the same address replaces the old one. */

export const MAX_IMAGE_BYTES = 1_000_000;
export const CODE_MINUTES = 15;
const MAX_ATTEMPTS = 5;

export function sniffImage(b: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

/** Accepts a data: URL or bare base64 from the browser. */
export function decodeImage(input: string) {
  const m = /^data:([a-z/+.-]+);base64,(.*)$/is.exec(input.trim());
  const b64 = (m ? m[2] : input).replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+=*$/.test(b64)) throw new ApiError(400, 'image_invalid', 'The image could not be read.');
  const bytes = Buffer.from(b64, 'base64');
  if (bytes.length > MAX_IMAGE_BYTES) throw new ApiError(413, 'image_too_large', 'The image is larger than 1 MB.');
  const mime = sniffImage(bytes);
  if (!mime) throw new ApiError(400, 'image_type', 'Use a PNG, JPEG or WebP image.');
  return { bytes, mime };
}

export async function saveMedia(q: Queryable, kind: 'avatar' | 'logo', input: string, by: string | null) {
  const { bytes, mime } = decodeImage(input);
  const id = `${kind}_${randomToken(18).replace(/[^A-Za-z0-9]/g, 'x')}`;
  await q.query(`INSERT INTO media (id, kind, mime, bytes, created_by) VALUES ($1,$2,$3,$4,$5)`, [id, kind, mime, bytes, by]);
  return id;
}

export async function loadMedia(q: Queryable, id: string) {
  if (!/^(avatar|logo)_[A-Za-z0-9]{10,40}$/.test(id)) return null;
  const [r] = await q.query<{ mime: string; bytes: Buffer | Uint8Array }>(`SELECT mime, bytes FROM media WHERE id=$1`, [id]);
  return r ? { mime: r.mime, bytes: Buffer.from(r.bytes) } : null;
}

export const mediaUrl = (id: string | null | undefined) => (id ? `/api/media/${id}` : null);

/* ------------------------------------------------------------ codes */

const hashCode = (id: string, code: string) => sha256Hex(`${id}:${code}`);

export async function issueCode(
  q: Queryable,
  purpose: 'signup' | 'email_change',
  email: string,
  opts: { userId?: string | null; payload?: unknown } = {},
) {
  // One live code per address and purpose.
  await q.query(`UPDATE email_codes SET used_at=NOW() WHERE email=$1 AND purpose=$2 AND used_at IS NULL`, [email, purpose]);
  const id = uuid();
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await q.query(
    `INSERT INTO email_codes (id, purpose, email, user_id, code_hash, payload_enc, expires_at) VALUES ($1,$2,$3,$4,$5,$6, NOW() + make_interval(mins => $7))`,
    [id, purpose, email, opts.userId ?? null, hashCode(id, code), opts.payload === undefined ? null : encryptSecret(JSON.stringify(opts.payload)), CODE_MINUTES],
  );
  return { id, code };
}

/** A fresh code for the same pending verification (same id), e.g. for test runs. */
export async function renewCode(q: Queryable, id: string) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const rows = await q.query(
    `UPDATE email_codes SET code_hash=$2, attempts=0, expires_at=NOW() + make_interval(mins => $3) WHERE id=$1 AND used_at IS NULL RETURNING id`,
    [id, hashCode(id, code), CODE_MINUTES],
  );
  return rows.length ? code : null;
}

/** Checks a code; on success marks it used and returns what was stored with it. */
export async function useCode<T = unknown>(q: Queryable, purpose: 'signup' | 'email_change', id: string, code: string, userId?: string) {
  const [r] = await q.query<{ email: string; user_id: string | null; code_hash: string; payload_enc: string | null; attempts: number; expired: boolean; used: boolean }>(
    `SELECT email, user_id, code_hash, payload_enc, attempts, (expires_at < NOW()) AS expired, (used_at IS NOT NULL) AS used FROM email_codes WHERE id=$1 AND purpose=$2`,
    [id, purpose],
  );
  const bad = (msg: string) => new ApiError(400, 'code_invalid', msg);
  if (!r || r.used || (userId && r.user_id !== userId)) throw bad('This code is no longer valid. Request a new one.');
  if (r.expired) throw bad('This code has expired. Request a new one.');
  if (r.attempts >= MAX_ATTEMPTS) throw bad('Too many wrong codes. Request a new one.');
  const ok = /^\d{6}$/.test(code) && crypto.timingSafeEqual(Buffer.from(hashCode(id, code)), Buffer.from(r.code_hash));
  if (!ok) {
    await q.query(`UPDATE email_codes SET attempts=attempts+1 WHERE id=$1`, [id]);
    const left = MAX_ATTEMPTS - r.attempts - 1;
    throw bad(left > 0 ? `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong codes. Request a new one.');
  }
  const [claimed] = await q.query(`UPDATE email_codes SET used_at=NOW() WHERE id=$1 AND used_at IS NULL RETURNING id`, [id]);
  if (!claimed) throw bad('This code is no longer valid. Request a new one.');
  return { email: r.email, userId: r.user_id, payload: (r.payload_enc ? JSON.parse(decryptSecret(r.payload_enc)) : null) as T };
}
