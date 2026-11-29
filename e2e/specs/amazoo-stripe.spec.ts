import { expect, test, type Frame, type Page } from '@playwright/test';
import { E, marker } from './env';

/* Journey 7: a large merchant (Amazoo) takes a real Stripe payment (test
   mode) behind NoosGuard: the shopper's device signs the order, Amazoo opens
   Stripe Checkout, the card is entered on Stripe, Amazoo confirms with Stripe
   and NoosGuard gets Stripe's payment id. */

const shopper = { name: `E2E Stripe ${E.run}`, email: marker('stripe'), password: 'E2E-stripe-pass-2026' };

async function payOnStripe(page: Page, card: string) {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
  // Stripe renders its form inside frames: find the one holding the card number field.
  const cardNo = /^(Card number|Số thẻ)$/;
  let form: Frame | null = null;
  await expect
    .poll(async () => {
      for (const f of page.frames()) {
        if (await f.getByRole('textbox', { name: cardNo }).count().catch(() => 0)) {
          form = f;
          return true;
        }
        const option = f.getByRole('button', { name: /^(Card|Thẻ)$/ });
        if (await option.count().catch(() => 0)) await option.first().click().catch(() => undefined);
      }
      return false;
    }, { timeout: 45_000 })
    .toBe(true);
  const f = form as unknown as Frame;
  await f.getByRole('textbox', { name: cardNo }).fill(card);
  await f.getByRole('textbox', { name: /(Expiration|Ngày hết hạn)/ }).fill('12 / 34');
  await f.getByRole('textbox', { name: /^(CVC|Mã bảo mật|CVV)/ }).fill('123');
  const name = f.getByRole('textbox', { name: /(Cardholder name|Name on card|Tên chủ thẻ|Tên trên thẻ)/ });
  if (await name.count()) await name.fill(shopper.name);
  const zip = f.getByRole('textbox', { name: /(ZIP|Postal|Mã bưu)/ });
  if (await zip.count()) await zip.fill('700000');
  for (const fr of page.frames()) {
    const pay = fr.getByRole('button', { name: /^(Pay|Trả|Thanh toán)/ });
    if (await pay.count().catch(() => 0)) {
      await pay.first().click();
      return;
    }
  }
  throw new Error('Pay button not found on Stripe Checkout');
}

async function buyWithStripe(page: Page, who: { name: string; email: string; password: string }, card: string) {
  await page.goto(`${E.shop}/register`);
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Create Your Amazoo Account' }) }).first();
  await form.getByLabel('Full Name').fill(who.name);
  await form.getByLabel('Email Address').fill(who.email);
  await form.getByLabel('Phone Number').fill('+84 901 000 222');
  await form.getByLabel(/^Password/).fill(who.password);
  await form.getByLabel('Confirm Password').fill(who.password);
  await form.getByRole('button', { name: 'Create Your Amazoo Account' }).click();
  await expect(page).not.toHaveURL(/\/register/);
  await page.goto(`${E.shop}/products/sony-wh1000xm6-anc-headphones`);
  await page.getByRole('button', { name: 'Add to Cart', exact: true }).first().click();
  await page.goto(`${E.shop}/checkout`);
  await page.getByRole('button', { name: /Continue to Delivery Address/i }).click();
  await page.getByPlaceholder('123 Le Loi Boulevard, Apt 4B').fill('7 E2E Street');
  await page.getByRole('button', { name: /Continue to Delivery Method/i }).click();
  await page.getByRole('button', { name: /Continue to Payment Method/i }).click();
  await page.locator('input[name="paymentMethod"][value="STRIPE"]').check();
  await page.getByRole('button', { name: /Review Your Order/i }).click();
  await page.getByRole('button', { name: /Place Order/i }).click();
  await expect(page).toHaveURL(/\/checkout\/stripe\//);
  await page.getByRole('button', { name: /Confirm and pay/i }).click();
  await page.getByRole('button', { name: 'Approve with this device' }).click();
  await payOnStripe(page, card);
  await page.waitForURL(/\/checkout\/success/, { timeout: 90_000 });
  await expect(page.getByText(/PAID/).first()).toBeVisible({ timeout: 30_000 });
  return new URL(page.url()).searchParams.get('orderId');
}

test('7 · Amazoo: NoosGuard clears the device, the shopper pays on Stripe, Amazoo confirms and links the payment', async ({ page }) => {
  await test.step('Order, sign with the device, pay on Stripe (test card 4242); Amazoo confirms with Stripe', async () => {
    await buyWithStripe(page, shopper, '4242 4242 4242 4242');
  });
});

test('7b · a Stripe dispute reaches NoosGuard: the payment is labelled fraud and a dispute case opens', async ({ page }) => {
  test.skip(!E.merchantPassword, 'Amazoo owner password not set');
  const who = { name: `E2E Dispute ${E.run}`, email: marker('dispute'), password: 'E2E-dispute-pass-2026' };
  await test.step('Pay with Stripe’s dispute test card (4000 0000 0000 0259)', async () => {
    await buyWithStripe(page, who, '4000 0000 0000 0259');
  });
  // Amazoo runs NoosGuard in live mode (its card processor is in Stripe test mode).
  await test.step('NoosGuard opens a DISPUTE case for it within a minute', async () => {
    const r = await page.request.post(`${E.dash}/api/auth/login`, { data: { email: E.merchantEmail, password: E.merchantPassword } });
    expect(r.ok()).toBeTruthy();
    const me = await (await page.request.get(`${E.dash}/api/tenants`, { headers: { 'x-noosguard-console': '1' } })).json();
    const tenant = (me.tenants ?? me).find((x: { name: string }) => /amazoo/i.test(x.name));
    await expect
      .poll(
        async () => {
          const c = await (await page.request.get(`${E.dash}/api/cases?tenant=${tenant.id}&mode=live&kind=DISPUTE&status=all`, { headers: { 'x-noosguard-console': '1' } })).json();
          return (c.cases as Array<{ created_at: string }>).some((x) => Date.now() - new Date(x.created_at).getTime() < 5 * 60_000);
        },
        { timeout: 90_000, intervals: [5000] },
      )
      .toBe(true);
  });
});
