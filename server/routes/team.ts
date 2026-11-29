import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { uuid } from '../lib/crypto';
import { ApiError, conflict, forbidden, notFound, parse, readJson } from '../lib/http';
import { checkCustomRole, MEMBER_PERMISSIONS, PERMISSION_GROUPS, PERMISSIONS } from '../lib/permissions';
import { audit } from '../services/audit';

/* Roles of a business: the built-in ones (fixed) and custom roles composed
   from the permission catalog. Only owners create, change or delete roles. */

type Vars = { Variables: { user: ConsoleUser } };

export function teamRoutes(db: Db) {
  const app = new Hono<Vars>();
  const ctx = (c: Parameters<typeof tenantContext>[1]) => tenantContext(db, c, c.get('user'));
  const ownerOnly = (t: Awaited<ReturnType<typeof ctx>>) => {
    if (t.memberRole !== 'OWNER' && t.user.role !== 'PLATFORM_ADMIN') throw forbidden('Only an owner can create or change roles.');
  };

  app.get('/roles', async (c) => {
    const t = await ctx(c);
    const custom = await db.query(
      `SELECT r.id, r.name, r.description, r.permissions, r.created_by, r.updated_at,
         (SELECT COUNT(*) FROM tenant_members m WHERE m.custom_role_id = r.id)::int AS members
       FROM tenant_roles r WHERE r.tenant_id=$1 ORDER BY r.name`,
      [t.tenant.id],
    );
    return c.json({
      catalog: PERMISSIONS,
      groups: PERMISSION_GROUPS,
      builtin: Object.entries(MEMBER_PERMISSIONS).map(([name, permissions]) => ({ name, permissions })),
      custom,
      mine: [...t.permissions],
      canEdit: t.memberRole === 'OWNER' || t.user.role === 'PLATFORM_ADMIN',
    });
  });

  const body = z.object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(300).default(''),
    permissions: z.array(z.string()).min(1).max(PERMISSIONS.length),
  });

  app.post('/roles', async (c) => {
    const t = await ctx(c);
    ownerOnly(t);
    const b = parse(body, await readJson(c));
    const perms = [...new Set(b.permissions)];
    const why = checkCustomRole(perms);
    if (why) throw new ApiError(400, 'invalid_role', why);
    const id = uuid();
    try {
      await db.query(`INSERT INTO tenant_roles (id, tenant_id, name, description, permissions, created_by) VALUES ($1,$2,$3,$4,$5,$6)`, [
        id, t.tenant.id, b.name, b.description, perms, t.actor.label,
      ]);
    } catch (err) {
      if (String((err as Error).message).includes('unique')) throw conflict('A role with this name already exists.');
      throw err;
    }
    await audit(db, t.actor, 'role.created', { tenantId: t.tenant.id, target: b.name, detail: { permissions: perms } });
    return c.json({ id }, 201);
  });

  app.put('/roles/:id', async (c) => {
    const t = await ctx(c);
    ownerOnly(t);
    const b = parse(body, await readJson(c));
    const perms = [...new Set(b.permissions)];
    const why = checkCustomRole(perms);
    if (why) throw new ApiError(400, 'invalid_role', why);
    const [before] = await db.query<{ permissions: string[] }>(`SELECT permissions FROM tenant_roles WHERE id=$1 AND tenant_id=$2`, [c.req.param('id'), t.tenant.id]);
    if (!before) throw notFound('Role not found.');
    await db.query(`UPDATE tenant_roles SET name=$3, description=$4, permissions=$5, updated_at=NOW() WHERE id=$1 AND tenant_id=$2`, [
      c.req.param('id'), t.tenant.id, b.name, b.description, perms,
    ]);
    await audit(db, t.actor, 'role.updated', { tenantId: t.tenant.id, target: b.name, detail: { before: before.permissions, after: perms } });
    return c.json({ ok: true });
  });

  app.delete('/roles/:id', async (c) => {
    const t = await ctx(c);
    ownerOnly(t);
    const [r] = await db.query<{ name: string; members: number }>(
      `SELECT name, (SELECT COUNT(*) FROM tenant_members m WHERE m.custom_role_id = r.id)::int AS members FROM tenant_roles r WHERE id=$1 AND tenant_id=$2`,
      [c.req.param('id'), t.tenant.id],
    );
    if (!r) throw notFound('Role not found.');
    if (r.members > 0) throw conflict(`${r.members} member(s) still have this role. Give them another role first.`);
    await db.query(`DELETE FROM tenant_roles WHERE id=$1`, [c.req.param('id')]);
    await audit(db, t.actor, 'role.deleted', { tenantId: t.tenant.id, target: r.name });
    return c.json({ ok: true });
  });

  return app;
}
