import { expect, test } from '@playwright/test';
import { E, marker, virtualPasskey } from './env';

/* The journeys a judge or a customer would actually take, end to end,
   against the deployed system. Serial: later journeys use what earlier ones
   created (the small seller's account). */

test.describe.configure({ mode: 'serial' });

const seller = { name: `E2E Seller ${E.run}`, email: marker('seller'), password: 'E2E-seller-pass-2026' };
const shopper = { name: `E2E Shopper ${E.run}`, email: marker('shopper'), password: 'E2E-shopper-pass-2026' };

async function step<T>(name: string, fn: () => Promise<T>) {
  return test.step(name, fn);
}

test('1 · a small seller signs up, onboards in three steps and sees a stolen card stopped', async ({ page }) => {
  await step('Sign up as an individual seller', async () => {
    await page.goto(`${E.dash}/admin/signup`);
    await page.locator('input[autocomplete=name]').fill(seller.name);
    await page.locator('input[type=email]').fill(seller.email);
    await page.locator('input[type=password]').fill(seller.password);
    const answer = page.waitForResponse((r) => r.url().endsWith('/api/auth/signup') && r.request().method() === 'POST');
    await page.locator('button[type=submit]').click();
    const res = await answer;
    if (res.status() === 202) {
      // Email confirmation is on: test addresses have no mailbox, so the runner asks for the code.
      const { verificationId } = (await res.json()) as { verificationId: string };
      const r = await page.request.post(`${E.dash}/api/internal/signup-code`, { headers: { 'x-ng-runner-token': E.runnerToken }, data: { verificationId } });
      expect(r.ok(), 'runner token needed to confirm a test sign-up').toBeTruthy();
      const { code } = (await r.json()) as { code: string };
      await page.locator('#signup-code').fill(code);
      await page.locator('button[type=submit]').click();
    }
    await expect(page).toHaveURL(/\/admin\/onboarding/);
  });
  await step('Skip website and connection for now', async () => {
    await page.getByRole('button', { name: /chưa có website/i }).click();
    await page.getByRole('button', { name: /Kết nối sau/i }).click();
  });
  await step('Try it now: stolen card — the bank declines, NoosGuard learns and blocks the retry', async () => {
    await page.getByRole('button', { name: /Thẻ bị đánh cắp/i }).click();
    await expect(page.getByText(/^Xong\./)).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText('ngân hàng từ chối', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('bị chặn', { exact: false }).first()).toBeVisible();
  });
  await step('Try it now: card-testing bot is stopped', async () => {
    await page.getByRole('button', { name: /Bot dò thẻ/i }).click();
    await expect(page.getByText(/^Xong\./)).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText(/bị chặn|tạm giữ/i).first()).toBeVisible();
  });
});

test('2 · NoosGuard staff find the new account, suspend it, and the seller sees it; then reactivate', async ({ browser }) => {
  test.skip(!E.staffPassword, 'E2E_STAFF_PASSWORD not set');
  const staff = await (await browser.newContext()).newPage();
  const merchant = await (await browser.newContext()).newPage();
  await step('Staff sign in to the platform admin', async () => {
    await staff.goto(`${E.admin}/ops/login`);
    await staff.locator('input[autocomplete=username]').fill(E.staffEmail);
    await staff.locator('input[type=password]').fill(E.staffPassword);
    await staff.keyboard.press('Enter');
    await expect(staff).toHaveURL(/\/ops$/);
  });
  await step('Find and suspend the account', async () => {
    await staff.goto(`${E.admin}/ops/accounts?q=${encodeURIComponent(seller.email)}`);
    await staff.getByRole('link', { name: new RegExp(seller.name) }).first().click();
    await staff.getByRole('textbox').last().fill(`E2E run ${E.run}: suspension check`);
    await staff.getByRole('button', { name: /Tạm khóa tài khoản|Suspend account/ }).click();
    await expect(staff.getByRole('button', { name: /Mở khóa|Reactivate/ })).toBeVisible();
  });
  await step('The seller sees the suspension in their dashboard', async () => {
    await merchant.goto(`${E.dash}/admin/login`);
    await merchant.locator('input[autocomplete=username]').fill(seller.email);
    await merchant.locator('input[type=password]').fill(seller.password);
    await merchant.keyboard.press('Enter');
    await expect(merchant.getByText(/đang bị NoosGuard tạm khóa|suspended by NoosGuard/i).first()).toBeVisible();
  });
  await step('Staff reactivate the account', async () => {
    await staff.getByRole('button', { name: /Mở khóa|Reactivate/ }).click();
    await expect(staff.getByRole('button', { name: /Tạm khóa tài khoản|Suspend account/ })).toBeVisible();
  });
});

test('3 · a merchant opens a held payment and reads the AI explanation and advice', async ({ page }) => {
  test.skip(!E.merchantPassword, 'E2E_MERCHANT_PASSWORD not set');
  await step('Sign in to the Amazoo business dashboard', async () => {
    await page.goto(`${E.dash}/admin/login`);
    await page.locator('input[autocomplete=username]').fill(E.merchantEmail);
    await page.locator('input[type=password]').fill(E.merchantPassword);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/admin(?!\/login)/);
  });
  await step('Open the first held payment', async () => {
    await page.goto(`${E.dash}/admin/ai`);
    const first = page.locator('a[href^="/admin/sessions/"]').first();
    await expect(first).toBeVisible();
    await first.click();
    await expect(page).toHaveURL(/\/admin\/sessions\//);
  });
  await step('See the six layers, the explanation and an advisory suggestion', async () => {
    await expect(page.getByText(/Quyết định được đưa ra thế nào/i)).toBeVisible();
    await expect(page.getByText(/^Gợi ý: /).first()).toBeVisible();
    await expect(page.getByText(/Chỉ là gợi ý\. Con người quyết định\./)).toBeVisible();
  });
});

test('4 · a shopper signs up on Amazoo, links NoosID with a passkey and approves a card payment', async ({ page }) => {
  const phone = await virtualPasskey(page.context(), page);
  await step('Create an Amazoo account', async () => {
    await page.goto(`${E.shop}/register`);
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Create Your Amazoo Account' }) }).first();
    await form.getByLabel('Full Name').fill(shopper.name);
    await form.getByLabel('Email Address').fill(shopper.email);
    await form.getByLabel('Phone Number').fill('+84 901 000 111');
    await form.getByLabel(/^Password/).fill(shopper.password);
    await form.getByLabel('Confirm Password').fill(shopper.password);
    await form.getByRole('button', { name: 'Create Your Amazoo Account' }).click();
    await expect(page).not.toHaveURL(/\/register/);
  });
  let linkUrl = '';
  await step('Account → Security → Link NoosID', async () => {
    await page.goto(`${E.shop}/account/security`);
    await page.getByRole('button', { name: 'Link NoosID' }).click();
    await expect(page.getByAltText('QR code to link NoosID')).toBeVisible();
    linkUrl = (await page.getByRole('link', { name: 'Open NoosID' }).getAttribute('href')) ?? '';
    expect(linkUrl).toContain('/id/link/');
  });
  await step('Create a NoosID with only a name and a passkey, right from the link', async () => {
    await page.goto(linkUrl);
    await page.getByRole('button', { name: /Tạo NoosID/i }).click();
    await page.getByLabel(/Họ tên/).fill(`E2E ${E.run}`);
    await page.getByRole('button', { name: /Tạo bằng passkey/i }).click();
    await expect(page.getByText(/^nid-[a-z0-9]{8}$/)).toBeVisible();
    await page.getByRole('button', { name: /Tôi đã lưu mã/ }).click();
  });
  await step('Confirm the link to Amazoo', async () => {
    await page.getByRole('button', { name: /^Liên kết / }).click();
    await expect(page.getByText(/Đã liên kết/)).toBeVisible();
  });
  await step('Buy something and pay by card', async () => {
    await page.goto(`${E.shop}/products/sony-wh1000xm6-anc-headphones`);
    await page.getByRole('button', { name: 'Add to Cart', exact: true }).first().click();
    await page.goto(`${E.shop}/checkout`);
    await page.getByRole('button', { name: /Continue to Delivery Address/i }).click();
    await page.getByPlaceholder('123 Le Loi Boulevard, Apt 4B').fill('1 E2E Street');
    await page.getByRole('button', { name: /Continue to Delivery Method/i }).click();
    await page.getByRole('button', { name: /Continue to Payment Method/i }).click();
    await page.locator('input[name="paymentMethod"][value="STRIPE"]').check();
    await page.getByRole('button', { name: /Review Your Order/i }).click();
    await page.getByRole('button', { name: /Place Order/i }).click();
    await expect(page).toHaveURL(/\/checkout\/stripe\//);
    await page.getByRole('button', { name: /Confirm and pay/i }).click();
  });
  let approveUrl = '';
  await step('Amazoo asks for approval in NoosID', async () => {
    await expect(page.getByText(/in NoosID$/).first()).toBeVisible();
    approveUrl = (await page.getByRole('link', { name: 'Open on this device' }).getAttribute('href')) ?? '';
    expect(approveUrl).toContain('/id/approve/');
  });
  await step('Approve with the passkey in NoosID', async () => {
    // The same passkey, carried into the NoosID tab (as on one phone).
    const id = await page.context().newPage();
    const idPhone = await virtualPasskey(page.context(), id);
    await idPhone.add(await phone.credentials());
    await id.goto(approveUrl);
    // If NoosID was closed while the shopper was on Amazoo, it asks for the passkey
    // again first (closing a site always signs out); then it shows the approval.
    const approve = id.getByRole('button', { name: /Duyệt bằng passkey/ });
    const signIn = id.getByRole('button', { name: /Đăng nhập bằng passkey/i });
    await expect(approve.or(signIn)).toBeVisible();
    if (await signIn.isVisible()) await signIn.click();
    await approve.click();
    await expect(id.getByText(/Đã duyệt/)).toBeVisible();
    await id.close();
  });
  await step('NoosGuard cleared it: Amazoo opens Stripe’s card page (or the order waits for review)', async () => {
    await expect
      .poll(async () => /checkout\.stripe\.com/.test(page.url()) || (await page.getByText(/being reviewed/i).count()) > 0, { timeout: 60_000 })
      .toBe(true);
  });
});

test('5 · a shopper buys merch at NoosForge Store: NoosGuard approves on the device; a blocked email domain never reaches PayPal', async ({ page }) => {
  const buy = async (email: string) => {
    await page.goto(`${E.merch}/p/photo-t-shirt-navy`);
    await page.getByRole('button', { name: 'L', exact: true }).click();
    await page.getByRole('button', { name: /Thêm vào giỏ/ }).click();
    await page.goto(`${E.merch}/checkout`);
    await page.getByLabel(/^Email/).fill(email);
    await page.getByLabel('Họ tên').fill(`E2E Merch ${E.run}`);
    await page.getByLabel('Địa chỉ').fill('1 E2E Street');
    await page.getByLabel(/Thành phố/).fill('HCMC');
    await page.getByRole('button', { name: /Kiểm tra an toàn/ }).click();
    await expect(page).toHaveURL(/\/orders\//);
  };
  await step('Order a photo tee; the browser signs with its device key; NoosGuard allows it', async () => {
    await buy(marker('merch'));
    await expect(page.getByText(/Chờ thanh toán|Đã duyệt/i).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/Đã qua kiểm tra an toàn|chưa bật thanh toán thẻ/).first()).toBeVisible();
  });
  await step('An order from a blocked email domain is stopped before any payment button', async () => {
    await buy(`e2e-${E.run}-blocked@blocked.e2e.test`);
    await expect(page.getByText('Bị chặn', { exact: false }).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('iframe[title*="PayPal"]')).toHaveCount(0);
  });
});
