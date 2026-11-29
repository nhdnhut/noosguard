# NoosGuard for WooCommerce

The plugin a WooCommerce shop installs to have every checkout checked by NoosGuard
before the payment is taken. NoosGuard serves the zip at
`/sdk/noosguard-woocommerce-1.0.0.zip` (built by the Dockerfile from
`noosguard-woocommerce/`).

How it works:
- **Checkout:** before the classic checkout form submits, `assets/checkout.js` runs
  `NoosGuard.checkout()` against four REST routes (`/wp-json/noosguard/v1/start|enroll|decide|status`).
  - The browser signs with its device key, or the shopper approves in NoosID.
  - ALLOW submits the form; HOLD waits on the page until the shop releases it; DENY stops it.
- **Server check:** WooCommerce accepts the order only if that NoosGuard session belongs to
  this shopper's WooCommerce session, matches the cart total and currency, was allowed (or
  released) and was not used for another order. If NoosGuard is unreachable, the fail mode
  decides (plugin setting, else the dashboard's).
- **Payment link:** `woocommerce_payment_complete` attaches the gateway transaction id to the
  session, so provider disputes reach the right payment.
- **Webhooks:** `/wp-json/noosguard/v1/webhook` checks the HMAC signature (5-minute window)
  before anything else; a rejected review puts the order on hold.

Limits (1.0): the Checkout **block** is not covered; the settings page warns when it is in use.

Tests:
- `php tests/webhook-signature-test.php`: signature checks, plain PHP.
- E2E journey 6 (`e2e/specs/woocommerce.spec.ts`): a real WordPress + WooCommerce shop
  from `deploy/wp-test/` with the plugin installed from the served zip. It covers an
  allowed order, a blocked email domain, and a held order released from the dashboard.
