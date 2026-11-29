import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { parse, readJson } from '../lib/http';
import {
  addEvidence,
  addNote,
  assignCase,
  caseFile,
  evidencePack,
  getCase,
  listCases,
  openManualCase,
  reopenCase,
  resolveCase,
  setCaseStatus,
} from '../services/cases';

/* Fraud cases in the business dashboard. Reads need membership; working a
   case needs 'cases' (owner, admin, analyst); approving or rejecting a held
   payment needs 'review' (owner, approver). */

type Vars = { Variables: { user: ConsoleUser } };
const id = z.string().uuid();

export function caseRoutes(db: Db) {
  const app = new Hono<Vars>();
  const ctx = (c: Parameters<typeof tenantContext>[1]) => tenantContext(db, c, c.get('user'));

  app.get('/', async (c) => {
    const t = await ctx(c);
    const r = await listCases(db, t.tenant, {
      status: c.req.query('status') ?? 'active',
      kind: c.req.query('kind'),
      assignee: c.req.query('assignee'),
      overdue: c.req.query('overdue') === '1',
      userId: t.user.id,
    });
    return c.json({ ...r, can: { work: t.can('cases'), review: t.can('review') }, me: t.user.id });
  });

  app.post('/', async (c) => {
    const t = await ctx(c);
    const body = parse(z.object({ sessionId: id, note: z.string().trim().max(2000).optional() }), await readJson(c));
    return c.json(await openManualCase(db, t, body.sessionId, body.note ?? null), 201);
  });

  app.get('/:id', async (c) => {
    const t = await ctx(c);
    return c.json({ ...(await getCase(db, t.tenant, c.req.param('id'))), can: { work: t.can('cases'), review: t.can('review') }, me: t.user.id });
  });

  app.post('/:id/assign', async (c) => {
    const t = await ctx(c);
    const body = parse(z.object({ assigneeId: id.nullable() }), await readJson(c));
    await assignCase(db, t, c.req.param('id'), body.assigneeId);
    return c.json({ ok: true });
  });

  app.post('/:id/status', async (c) => {
    const t = await ctx(c);
    const body = parse(z.object({ status: z.enum(['OPEN', 'INVESTIGATING']) }), await readJson(c));
    await setCaseStatus(db, t, c.req.param('id'), body.status);
    return c.json({ ok: true });
  });

  app.post('/:id/notes', async (c) => {
    const t = await ctx(c);
    const body = parse(z.object({ body: z.string().trim().min(1).max(4000), mentions: z.array(id).max(10).default([]) }), await readJson(c));
    return c.json(await addNote(db, t, c.req.param('id'), body.body, body.mentions));
  });

  app.post('/:id/evidence', async (c) => {
    const t = await ctx(c);
    const body = parse(
      z.object({
        text: z.string().trim().min(1).max(4000).optional(),
        url: z.string().trim().url().max(500).optional(),
        file: z.object({ name: z.string().trim().min(1).max(200), type: z.string().max(100), base64: z.string().max(2_900_000) }).optional(),
      }),
      await readJson(c),
    );
    await addEvidence(db, t, c.req.param('id'), {
      text: body.text,
      url: body.url,
      file: body.file ? { name: body.file.name, type: body.file.type, data: Buffer.from(body.file.base64, 'base64') } : undefined,
    });
    return c.json({ ok: true }, 201);
  });

  app.get('/:id/files/:eid', async (c) => {
    const t = await ctx(c);
    const f = await caseFile(db, t.tenant, c.req.param('id'), c.req.param('eid'));
    // Always a download, never rendered inline on our origin.
    return new Response(new Uint8Array(f.file), {
      headers: {
        'content-type': f.file_type,
        'content-disposition': `attachment; filename="${f.file_name.replace(/[^\w.\- ]/g, '_')}"`,
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
        'cache-control': 'private, no-store',
      },
    });
  });

  app.post('/:id/resolve', async (c) => {
    const t = await ctx(c);
    const body = parse(
      z.object({ resolution: z.enum(['approve', 'reject', 'fraud_confirmed', 'legit_confirmed', 'no_action']), note: z.string().trim().max(2000).optional() }),
      await readJson(c),
    );
    await resolveCase(db, t, c.req.param('id'), body.resolution, body.note ?? null);
    return c.json({ ok: true });
  });

  app.post('/:id/reopen', async (c) => {
    const t = await ctx(c);
    const body = parse(z.object({ note: z.string().trim().max(2000).optional() }), await readJson(c));
    await reopenCase(db, t, c.req.param('id'), body.note ?? null);
    return c.json({ ok: true });
  });

  app.get('/:id/evidence-pack', async (c) => {
    const t = await ctx(c);
    return c.json(await evidencePack(db, t.tenant, c.req.param('id')));
  });

  return app;
}
