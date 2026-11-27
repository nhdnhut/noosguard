import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { env } from './env';

/* One SQL surface for both drivers: embedded PGlite for local development and
   tests, node-postgres for docker / production. */

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Db extends Queryable {
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  driver: 'pglite' | 'pg';
}

function pgliteDb(client: PGlite): Db {
  // PGlite is single-connection: serialise transactions behind a promise chain.
  let chain: Promise<unknown> = Promise.resolve();
  const q: Queryable = {
    async query<T>(sql: string, params: unknown[] = []) {
      const res = await client.query<T>(sql, params as never[]);
      return res.rows;
    },
  };
  return {
    driver: 'pglite',
    query: (sql, params) => {
      const run = chain.then(() => q.query(sql, params));
      chain = run.catch(() => undefined);
      return run as never;
    },
    tx: <T>(fn: (q: Queryable) => Promise<T>) => {
      const run = chain.then(() => client.transaction(async (t) => fn({
        async query<R>(sql: string, params: unknown[] = []) {
          const res = await t.query<R>(sql, params as never[]);
          return res.rows;
        },
      })));
      chain = run.catch(() => undefined);
      return run as Promise<T>;
    },
    close: () => client.close(),
  };
}

function pgDb(pool: pg.Pool): Db {
  return {
    driver: 'pg',
    async query<T>(sql: string, params: unknown[] = []) {
      const res = await pool.query(sql, params);
      return res.rows as T[];
    },
    async tx<T>(fn: (q: Queryable) => Promise<T>) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await fn({
          async query<R>(sql: string, params: unknown[] = []) {
            const res = await client.query(sql, params);
            return res.rows as R[];
          },
        });
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

export async function openDb(url = env.databaseUrl): Promise<Db> {
  if (url.startsWith('postgres://') || url.startsWith('postgresql://')) {
    return pgDb(new pg.Pool({ connectionString: url, max: 10 }));
  }
  if (url === 'memory://') {
    const client = new PGlite();
    await client.waitReady;
    return pgliteDb(client);
  }
  const raw = url.startsWith('pglite://') ? url.slice('pglite://'.length) : url;
  const dir = path.resolve(process.cwd(), raw);
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const client = new PGlite(dir);
  await client.waitReady;
  return pgliteDb(client);
}

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

export async function migrate(db: Db) {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  const done = new Set(
    (await db.query<{ name: string }>('SELECT name FROM schema_migrations')).map((r) => r.name),
  );
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await db.tx(async (q) => {
      for (const stmt of sql.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) {
        await q.query(stmt);
      }
      await q.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    });
  }
}
