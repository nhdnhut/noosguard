import { Hono } from 'hono';
import type { Db } from '../db';
import { applyOutcome, loadConnector, paypalOutcome, stripeOutcome, verifyPayPal, verifyStripe } from '../services/connectors';

/* Public webhook endpoints for payment providers. Authenticated only by the
   provider's signature (and the unguessable token in the path). */
export function connectorRoutes(db: Db) {
  const app = new Hono();

  app.post('/stripe/:token', async (c) => {
    const conn = await loadConnector(db, 'stripe', c.req.param('token'));
    if (!conn) return c.json({ error: 'unknown connector' }, 404);
    const raw = await c.req.text();
    if (!conn.config.signingSecret) {
      await db.query(`UPDATE payment_connectors SET last_error='Add the Stripe signing secret in Settings → Payment providers' WHERE id=$1`, [conn.id]);
      return c.json({ error: 'signing secret not set' }, 400);
    }
    if (!verifyStripe(raw, c.req.header('stripe-signature'), conn.config.signingSecret)) {
      await db.query(`UPDATE payment_connectors SET last_error='Invalid Stripe signature' WHERE id=$1`, [conn.id]);
      return c.json({ error: 'invalid signature' }, 400);
    }
    const applied = await applyOutcome(db, conn, stripeOutcome(JSON.parse(raw)));
    return c.json({ received: true, labels: applied });
  });

  app.post('/paypal/:token', async (c) => {
    const conn = await loadConnector(db, 'paypal', c.req.param('token'));
    if (!conn) return c.json({ error: 'unknown connector' }, 404);
    const raw = await c.req.text();
    let ok = false;
    try {
      ok = await verifyPayPal(raw, (k) => c.req.header(k), conn.config);
    } catch (err) {
      await db.query(`UPDATE payment_connectors SET last_error=$2 WHERE id=$1`, [conn.id, (err instanceof Error ? err.message : 'PayPal verification failed').slice(0, 200)]);
      return c.json({ error: 'verification unavailable' }, 503);
    }
    if (!ok) {
      await db.query(`UPDATE payment_connectors SET last_error='Invalid PayPal signature' WHERE id=$1`, [conn.id]);
      return c.json({ error: 'invalid signature' }, 400);
    }
    const applied = await applyOutcome(db, conn, paypalOutcome(JSON.parse(raw)));
    return c.json({ received: true, labels: applied });
  });
  return app;
}
