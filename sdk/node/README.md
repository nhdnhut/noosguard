# @noosguard/node

Official NoosGuard server SDK. Zero dependencies, Node 18+, ESM and CommonJS.

```sh
npm i https://site.noosguard.workers.dev/sdk/noosguard-node-1.0.0.tgz
```

## 1. Add the browser tag to your checkout page

```html
<script src="https://site.noosguard.workers.dev/sdk/noosguard.js" data-key="ngp_test_…" async></script>
```

## 2. Four small routes on your server

```js
import { NoosGuard } from '@noosguard/node';
const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY }); // ngk_test_… / ngk_live_…

// Amount and customer come from YOUR database, never from the browser.
app.post('/api/noosguard/start', async (req, res) => {
  const order = await orders.find(req.body.orderId);
  const customerRef = `user:${order.customerId}`;
  const start = await ng.checkout.start({
    orderRef: order.number, amountCents: order.totalCents, currency: order.currency,
    customerRef, deviceRef: req.body.deviceRef,
  });
  await orders.attachNoosGuard(order.id, start.sessionId);
  res.json({ ...start, scope: `myshop:${customerRef}` });
});
app.post('/api/noosguard/enroll', async (req, res) => {
  const s = await ng.sessions.get(req.body.sessionId);
  res.json(await ng.devices.enroll(s.customerRef, req.body.publicJwk, req.get('user-agent')));
});
app.post('/api/noosguard/decide', async (req, res) => {
  res.json(await ng.checkout.complete(req.body.sessionId, req.body.action, req.body.signature));
});
app.post('/api/noosguard/status', async (req, res) => {
  res.json(await ng.checkout.status(req.body.sessionId));
});
```

## 3. In the page, before charging

```js
const { verdict } = await NoosGuard.checkout({
  start: '/api/noosguard/start', enroll: '/api/noosguard/enroll',
  decide: '/api/noosguard/decide', status: '/api/noosguard/status',
  body: { orderId },
});
if (verdict === 'ALLOW') chargeTheCard();      // your gateway: PayPal, Stripe, OnePay…
else if (verdict === 'HOLD') showUnderReview(); // you get a webhook when it is released/rejected
else showDeclined();
```

Always re-check the verdict on your server (`ng.sessions.get(id)`) before capturing money.

## 4. Webhooks

```js
app.post('/webhooks/noosguard', express.raw({ type: 'application/json' }), (req, res) => {
  const event = ng.webhooks.verify(req.body, req.get('x-noosguard-signature'), process.env.NOOSGUARD_WEBHOOK_SECRET);
  if (event.event === 'session.released') captureHeldPayment(event.data.orderRef);
  if (event.event === 'session.rejected') cancelOrder(event.data.orderRef);
  res.sendStatus(200);
});
```

## When NoosGuard is unreachable

Errors with `err.unavailable === true` (network, timeout, 5xx) mean NoosGuard could not
answer. Apply the fail mode you chose in Dashboard → Settings → Protection: allow the payment
(fail open) or hold it for review (fail closed).

## API

| Method | |
|---|---|
| `checkout.start(input)` | Create a trust session; tells you what happens next (`deny` / `sign` / `noosid`). |
| `checkout.complete(id, action, signature)` | Submit the device signature; returns the verdict. |
| `checkout.status(id)` | Current verdict and review state. |
| `sessions.create/get/decide/review/explain` | Lower-level session calls. |
| `sessions.attachPayment(id, paymentRef)` | After charging: link the gateway payment id (disputes become labels). |
| `protection()` | Your dashboard settings, e.g. `failMode` (`open`/`closed`). |
| `devices.enroll/unlink` | Bind or remove the shopper's browser key. |
| `customers.risk(ref)` | History and counts for one customer. |
| `noosid.linkCode(ref)` / `noosid.status(ref)` | Let a customer link NoosID. |
| `events.report(e)` | Tell NoosGuard what the bank answered (declines teach the model). |
| `webhooks.verify(raw, header, secret)` | Verify `X-NoosGuard-Signature` and parse the event. |
