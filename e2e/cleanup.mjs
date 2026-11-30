/* Removes what an e2e run created, by its markers only:
   - console users and their businesses:  e2e-<run>-*@example.com
   - NoosID accounts named "E2E <run>" without an email
   - Amazoo shoppers e2e-<run>-*@example.com, their orders, and the
     NoosGuard decisions made for them.
   - the WooCommerce test shop's test-mode checkout sessions (a fixture business).
   E2E_RUN=<run> limits the cleanup to one run; E2E_RUN=* removes every
   leftover e2e marker. Prints counts; never touches anything else. */
import pg from 'pg';

const run = process.env.E2E_RUN || '';
if (!run) throw new Error('E2E_RUN is required (a run id, or * for all e2e leftovers)');
const like = run === '*' ? 'e2e-%@%' : `e2e-${run}-%@%`;
const nameRe = run === '*' ? '^E2E [A-Za-z0-9]+$' : `^E2E ${run.replace(/[^A-Za-z0-9]/g, '')}$`;

async function withDb(url, fn) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    await c.query('BEGIN');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (err) {
    await c.query('ROLLBACK');
    throw err;
  } finally {
    await c.end();
  }
}

const report = {};
// Read the shoppers' ids from Amazoo first (NoosGuard knows them as user:<id>),
// clean NoosGuard, and only then delete the Amazoo side: a failure leaves both
// sides findable for the next run.
const amazooRefs = await withDb(process.env.AMAZOO_DB_URL, async (c) => {
  const { rows } = await c.query(`SELECT id FROM users WHERE email LIKE $1`, [like]);
  return rows.map((r) => `user:${r.id}`);
});

// Hosted-page journey: its sessions carry orderRef E2EPG-<run> (pages cascade).
await withDb(process.env.NG_DB_URL, async (c) => {
  const pat = run === '*' ? 'E2EPG-%' : `E2EPG-${run}`;
  report.hostedPages = (await c.query(`DELETE FROM tx_sessions WHERE order_ref LIKE $1`, [pat])).rowCount;
  // Only this run's guest devices (another run's sessions may still use theirs).
  const guests = run === '*' ? 'guest:e2e-%' : `guest:e2e-${run}%`;
  await c.query(`DELETE FROM devices d WHERE d.customer_ref LIKE $1 AND NOT EXISTS (SELECT 1 FROM tx_sessions s WHERE s.device_id = d.id)`, [guests]);
});

// WooCommerce test shop (optional): its NoosGuard business is a test fixture,
// so every test-mode checkout session it holds (orderRef WC-…) is e2e data.
if (process.env.E2E_WP_NG_TENANT) {
  await withDb(process.env.NG_DB_URL, async (c) => {
    report.wooSessions = (await c.query(`DELETE FROM tx_sessions WHERE tenant_id=$1 AND NOT livemode AND order_ref LIKE 'WC-%'`, [process.env.E2E_WP_NG_TENANT])).rowCount;
  });
}

// NoosForge Store (optional): e2e orders and the NoosGuard sessions they opened.
const merchSessions = process.env.MERCH_DB_URL
  ? await withDb(process.env.MERCH_DB_URL, async (c) => {
      const { rows } = await c.query(`SELECT ng_session_id FROM orders WHERE email LIKE $1 AND ng_session_id IS NOT NULL`, [like]);
      return rows.map((r) => r.ng_session_id);
    })
  : [];

await withDb(process.env.NG_DB_URL, async (c) => {
  if (merchSessions.length) {
    const { rows } = await c.query(`SELECT DISTINCT customer_ref FROM tx_sessions WHERE id::text = ANY($1)`, [merchSessions]);
    report.ngMerchSessions = (await c.query(`DELETE FROM tx_sessions WHERE id::text = ANY($1)`, [merchSessions])).rowCount;
    const refs = rows.map((r) => r.customer_ref).filter((r) => r.startsWith('guest:'));
    if (refs.length) await c.query(`DELETE FROM devices WHERE customer_ref = ANY($1)`, [refs]);
  }
  const { rows: e2eIds } = await c.query(`SELECT id FROM noosid_users WHERE email IS NULL AND display_name ~ $1`, [nameRe]);
  const ids = e2eIds.map((r) => r.id);
  // Shoppers also reachable through their e2e NoosID links.
  const { rows: linked } = ids.length ? await c.query(`SELECT DISTINCT customer_ref FROM noosid_links WHERE user_id = ANY($1)`, [ids]) : { rows: [] };
  const refs = [...new Set([...amazooRefs, ...linked.map((r) => r.customer_ref)])];
  report.ngShopperDecisions = refs.length ? (await c.query(`DELETE FROM tx_sessions WHERE customer_ref = ANY($1)`, [refs])).rowCount : 0;
  if (refs.length) await c.query(`DELETE FROM devices WHERE customer_ref = ANY($1)`, [refs]);
  if (ids.length) await c.query(`DELETE FROM noosid_link_codes WHERE claimed_by = ANY($1)`, [ids]);
  report.ngNoosidUsers = ids.length ? (await c.query(`DELETE FROM noosid_users WHERE id = ANY($1)`, [ids])).rowCount : 0;
  const { rows: tenants } = await c.query(
    `SELECT DISTINCT m.tenant_id FROM tenant_members m JOIN users u ON u.id = m.user_id WHERE u.email LIKE $1 AND m.role = 'OWNER'`,
    [like],
  );
  report.ngBusinesses = tenants.length ? (await c.query(`DELETE FROM tenants WHERE id = ANY($1)`, [tenants.map((t) => t.tenant_id)])).rowCount : 0;
  report.ngUsers = (await c.query(`DELETE FROM users WHERE email LIKE $1`, [like])).rowCount;
});

await withDb(process.env.AMAZOO_DB_URL, async (c) => {
  // Orders not yet shipped still hold reserved stock: give it back first, or
  // every run leaves units reserved forever and the product stops selling.
  report.amazooStockReleased = (
    await c.query(
      `UPDATE inventory i SET reserved = GREATEST(0, i.reserved - x.qty), updated_at = NOW()
       FROM (SELECT oi.sku_id, SUM(oi.quantity)::int AS qty FROM order_items oi JOIN orders o ON o.id = oi.order_id
             WHERE lower(o.customer_email) LIKE $1 AND o.fulfillment_status IN ('PENDING','CONFIRMED','PROCESSING','PACKED')
             GROUP BY oi.sku_id) x
       WHERE i.sku_id = x.sku_id`,
      [like],
    )
  ).rowCount;
  report.amazooOrders = (await c.query(`DELETE FROM orders WHERE lower(customer_email) LIKE $1`, [like])).rowCount;
  report.amazooUsers = (await c.query(`DELETE FROM users WHERE email LIKE $1`, [like])).rowCount;
});

if (process.env.MERCH_DB_URL) {
  await withDb(process.env.MERCH_DB_URL, async (c) => {
    report.merchOrders = (await c.query(`DELETE FROM orders WHERE email LIKE $1`, [like])).rowCount;
  });
}

console.log(JSON.stringify({ cleanup: run, ...report }));
