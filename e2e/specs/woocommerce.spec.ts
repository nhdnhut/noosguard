import { expect, test, type Page } from '@playwright/test';
import { E, marker } from './env';

/* Journey 6: a WooCommerce shop protected by the NoosGuard plugin, installed
   from the zip NoosGuard serves. The test shop runs only on the stack network
   (http://wp-test), so the browser is told to treat it as a secure origin
   (WebCrypto device keys need one), exactly as an https shop would be. */

const WP = process.env.E2E_WP || '';
const ng = {
  email: process.env.E2E_WP_NG_EMAIL || '',
  password: process.env.E2E_WP_NG_PASSWORD || '',
  tenant: process.env.E2E_WP_NG_TENANT || '',
};

// The full Chromium build honours this flag; the headless shell does not.
test.use({ channel: 'chromium', launchOptions: { args: [`--unsafely-treat-insecure-origin-as-secure=${WP || 'http://wp-test'}`] }, locale: 'en-US' });
test.skip(!WP || !ng.tenant, 'WooCommerce test shop not configured (E2E_WP, E2E_WP_NG_*)');

async function checkout(page: Page, email: string, qty = 1) {
  await page.goto(`${WP}/product/signal-lightstick/`);
  await page.locator('input.qty').fill(String(qty));
  await page.getByRole('button', { name: /add to cart/i }).click();
  await expect(page.getByText(/has been added to your cart|have been added to your cart/i)).toBeVisible();
  await page.goto(`${WP}/checkout/`);
  await page.locator('#billing_first_name').fill('E2E');
  await page.locator('#billing_last_name').fill(`WooCommerce ${E.run}`);
  await page.locator('#billing_address_1').fill('1 E2E Street');
  await page.locator('#billing_city').fill('Ho Chi Minh');
  if (await page.locator('#billing_postcode').isVisible()) await page.locator('#billing_postcode').fill('700000');
  await page.locator('#billing_phone').fill('0900000000');
  await page.locator('#billing_email').fill(email);
  await page.locator('#place_order').click();
}

/** The NoosGuard dashboard API, as the shop owner. */
async function dash(page: Page) {
  const r = await page.request.post(`${E.dash}/api/auth/login`, { data: { email: ng.email, password: ng.password } });
  expect(r.ok()).toBeTruthy();
  const q = `tenant=${ng.tenant}&mode=test`;
  return {
    get: async (path: string) => (await page.request.get(`${E.dash}/api${path}${path.includes('?') ? '&' : '?'}${q}`, { headers: { 'x-noosguard-console': '1' } })).json(),
    post: (path: string, data: unknown) => page.request.post(`${E.dash}/api${path}${path.includes('?') ? '&' : '?'}${q}`, { data, headers: { 'x-noosguard-console': '1' } }),
  };
}

test('6 · a WooCommerce shop with the NoosGuard plugin: allowed order, blocked domain, held order released from the dashboard', async ({ page, context }) => {
  await test.step('A shopper checks out; the browser signs with its device key; the order is placed', async () => {
    await checkout(page, marker('woo'));
    await expect(page.getByText(/order has been received/i)).toBeVisible({ timeout: 60_000 });
  });

  await test.step('A shopper from a blocked email domain is stopped before the order exists', async () => {
    await context.clearCookies({ domain: new URL(WP).hostname });
    await checkout(page, `e2e-${E.run}-blocked@blocked.e2e.test`);
    await expect(page.locator('#noosguard-notice')).toContainText(/stopped by the shop/i, { timeout: 60_000 });
    await expect(page).toHaveURL(/\/checkout\/?$/);
  });

  await test.step('A large order is held; the owner releases it in NoosGuard; the checkout continues by itself', async () => {
    await context.clearCookies({ domain: new URL(WP).hostname });
    await checkout(page, marker('woo-held'), 3); // $135, above the shop's $100 hold line
    await expect(page.locator('#noosguard-notice')).toContainText(/quick extra check/i, { timeout: 60_000 });
    const api = await dash(page);
    let held: { id: string } | undefined;
    await expect
      .poll(async () => {
        const r = await api.get('/sessions?review=PENDING');
        held = (r.sessions as Array<{ id: string; orderRef: string; amountCents: number }>).find((s) => s.orderRef.startsWith('WC-') && s.amountCents === 13_500);
        return Boolean(held);
      }, { timeout: 30_000 })
      .toBe(true);
    expect((await api.post(`/sessions/${held!.id}/review`, { decision: 'release', note: 'E2E: owner approved' })).ok()).toBeTruthy();
    await expect(page.getByText(/order has been received/i)).toBeVisible({ timeout: 60_000 });
  });
});
