import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { decryptSecret, safeEqualHex, sha256Hex, uuid } from '../lib/crypto';
import { undeliverable } from '../services/mailer';
import { issueCode } from '../services/profile';
import { forbidden, notFound, parse, readJson } from '../lib/http';

/* The e2e-runner container talks to NoosGuard over the internal network with
   a shared token (NG_RUNNER_TOKEN): it claims queued runs and reports
   results. Artifacts (HTML report, videos, screenshots) land on a shared
   volume that staff read through /api/ops/tests/:id/files/… */

export const artifactsRoot = () => path.resolve(process.env.NG_E2E_ARTIFACTS || './e2e-artifacts');
export const runnerConfigured = () => Boolean(process.env.NG_RUNNER_TOKEN);

export function internalRoutes(db: Db) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    const token = process.env.NG_RUNNER_TOKEN;
    const given = c.req.header('x-ng-runner-token') ?? '';
    if (!token || !safeEqualHex(sha256Hex(given), sha256Hex(token))) throw forbidden('Runner token required.');
    await next();
  });

  /** End-to-end runs sign up with reserved test addresses (no mailbox): a
      fresh code for such a pending sign-up. Real addresses are refused. */
  app.post('/signup-code', async (c) => {
    const { verificationId } = (await c.req.json().catch(() => ({}))) as { verificationId?: string };
    const [row] = await db.query<{ email: string; payload_enc: string | null }>(
      `SELECT email, payload_enc FROM email_codes WHERE id=$1 AND purpose='signup' AND used_at IS NULL AND expires_at > NOW()`,
      [String(verificationId ?? '')],
    );
    if (!row?.payload_enc || !undeliverable(row.email)) throw forbidden('Only pending sign-ups with reserved test addresses.');
    const { id, code } = await issueCode(db, 'signup', row.email, { payload: JSON.parse(decryptSecret(row.payload_enc)) });
    return c.json({ verificationId: id, code });
  });

  /** Claim the oldest queued run (null when there is none). */
  app.post('/tests/claim', async (c) => {
    const rows = await db.query<{ id: string }>(
      `UPDATE test_runs SET status='RUNNING', started_at=NOW()
       WHERE id = (SELECT id FROM test_runs WHERE status='QUEUED' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
       RETURNING id`,
    );
    return c.json({ run: rows[0] ?? null });
  });

  app.post('/tests/:id/complete', async (c) => {
    const body = parse(
      z.object({ status: z.enum(['PASSED', 'FAILED', 'ERROR']), summary: z.record(z.string(), z.unknown()).default({}), error: z.string().max(4000).optional() }),
      await readJson(c),
    );
    const rows = await db.query(
      `UPDATE test_runs SET status=$2, summary=$3, error=$4, finished_at=NOW() WHERE id=$1 AND status='RUNNING' RETURNING id`,
      [c.req.param('id'), body.status, JSON.stringify(body.summary), body.error ?? null],
    );
    if (!rows.length) throw notFound('Run not found or not running.');
    return c.json({ ok: true });
  });
  return app;
}

export async function queueRun(db: Db, trigger: 'manual' | 'schedule', by: string) {
  const [busy] = await db.query(`SELECT 1 FROM test_runs WHERE status IN ('QUEUED','RUNNING') AND created_at > NOW() - interval '1 hour'`);
  if (busy) return null;
  const id = uuid();
  await db.query(`INSERT INTO test_runs (id, trigger, requested_by) VALUES ($1,$2,$3)`, [id, trigger, by]);
  return id;
}

/** A run left RUNNING for over 30 minutes (runner crashed) is closed as ERROR. */
export async function expireStaleRuns(db: Db) {
  await db.query(
    `UPDATE test_runs SET status='ERROR', error='Runner did not report within 30 minutes', finished_at=NOW()
     WHERE status='RUNNING' AND started_at < NOW() - interval '30 minutes'`,
  );
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webm': 'video/webm',
  '.zip': 'application/zip',
  '.svg': 'image/svg+xml',
  '.md': 'text/plain; charset=utf-8',
};

/** Resolves a requested artifact inside the run's folder (no path traversal). */
export function artifactFile(runId: string, rel: string) {
  if (!/^[0-9a-f-]{36}$/i.test(runId)) return null;
  const base = path.join(artifactsRoot(), runId);
  const file = path.resolve(base, rel);
  if (!file.startsWith(base + path.sep)) return null;
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
  return { file, type: TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' };
}
