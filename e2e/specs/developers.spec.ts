import { expect, test } from '@playwright/test';
import { E } from './env';

/* Journey 8: a developer at a small shop uses the dashboard's API explorer to
   create a hosted protected checkout page; the shopper confirms it on their
   phone and lands back on the shop with a signed ALLOW. */

const owner = { email: process.env.E2E_MERCH_NG_EMAIL || '', password: process.env.E2E_MERCH_NG_PASSWORD || '' };
test.skip(!owner.email || !owner.password, 'Store owner credentials not configured (E2E_MERCH_NG_EMAIL/PASSWORD)');

test('8 · hosted checkout page: created from the API explorer, confirmed on a phone, returned to the shop signed', async ({ page, browser }) => {
  let url = '';
  await test.step('The developer creates a page in the API explorer (test mode, real request)', async () => {
    await page.goto(`${E.dash}/admin/login`);
    await page.getByLabel(/Email/i).first().fill(owner.email);
    await page.getByLabel(/Mật khẩu|Password/i).first().fill(owner.password);
    await page.getByRole('button', { name: /Đăng nhập|Sign in/i }).click();
    await page.waitForURL((u) => !u.pathname.includes('login'));
    await page.goto(`${E.dash}/admin/developers?tab=explorer`);
    await page.getByLabel('Endpoint').selectOption({ label: 'POST /v1/checkout/pages' });
    const body = {
      orderRef: `E2EPG-${E.run}`,
      amountCents: 3000,
      currency: 'USD',
      customerRef: `guest:e2e-${E.run}`,
      returnUrl: `${E.merch}/?from=noosguard`,
      cancelUrl: `${E.merch}/cart`,
      locale: 'vi',
    };
    await page.getByLabel('Body JSON').fill(JSON.stringify(body, null, 2));
    await page.getByRole('button', { name: /Gửi request/ }).click();
    await expect(page.getByText(/201 ·/)).toBeVisible({ timeout: 30_000 });
    url = JSON.parse(await page.locator('pre').filter({ hasText: '"url"' }).first().innerText()).url;
    expect(url).toMatch(/\/pay\/pg_/);
  });
  await test.step('The shopper confirms on their phone and returns to the shop with a signed ALLOW', async () => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'vi-VN' });
    const p = await phone.newPage();
    await p.goto(url);
    await p.getByRole('button', { name: /Xác nhận trên thiết bị này/ }).click();
    await p.waitForURL(/from=noosguard/, { timeout: 45_000 });
    const back = new URL(p.url());
    expect(back.searchParams.get('ng_verdict')).toBe('ALLOW');
    expect(back.searchParams.get('ng_sig')).toMatch(/^[0-9a-f]{64}$/);
    await phone.close();
  });
});
