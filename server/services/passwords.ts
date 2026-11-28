import type { Queryable } from '../db';
import { randomToken, sha256Hex } from '../lib/crypto';

/** One-time password link, valid 24 h. Earlier unused links of the same user are revoked. */
export async function issueReset(q: Queryable, userId: string, createdBy: string) {
  const token = randomToken(24);
  await q.query(`UPDATE password_resets SET used_at=NOW() WHERE user_id=$1 AND used_at IS NULL`, [userId]);
  await q.query(
    `INSERT INTO password_resets (token_hash, user_id, created_by, expires_at) VALUES ($1,$2,$3, NOW() + interval '24 hours')`,
    [sha256Hex(token), userId, createdBy],
  );
  return { resetToken: token, resetPath: `/reset-password?token=${encodeURIComponent(token)}`, expiresInHours: 24 };
}
