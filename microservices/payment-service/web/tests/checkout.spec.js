import { expect, test } from "@playwright/test";

test.use({ baseURL: process.env.FRONTEND_URL || "http://localhost:5173", channel: process.env.CHROME_CHANNEL || undefined });
test.setTimeout(100000);

async function begin(page, mode) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("#username").fill(process.env.STORE_USERNAME || "user");
  await page.locator("#password").fill(process.env.STORE_PASSWORD || "mock");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: /Add to bag/, disabled: false }).first().click();
  await page.getByRole("button", { name: "Place order" }).click();
  if (mode !== "bakong") {
    await page.getByRole("button", { name: /Stripe/ }).click();
    await page.locator("select").selectOption(mode);
  }
  let hosted;
  if (mode === "hosted_page") {
    await page.route("**/api/payments", async route => {
      const response = await route.fetch();
      hosted = await response.json();
      await route.fulfill({ response });
    });
  }
  const created = page.waitForResponse(r => r.url().endsWith("/api/payments") && r.request().method() === "POST");
  await page.getByText("Continue to payment").click();
  const response = await created;
  expect(response.status()).toBe(201);
  return hosted || response.json();
}

test("sign in, order by product ID, renew KHQR and wait for Spring confirmation", async ({ page }) => {
  const product = { id: "p1", sku: "tote", name: "Tote", price: "28.00", quantity: 2 };
  const order = { id: "order", total_amount: "28.00", status: "PENDING", items: [{ ...product, quantity: 1 }] };
  let status = "pending";
  let attempt = 0;
  const payment = () => ({
    id: String(attempt), method: "bakong", amount: "28.00", currency: "USD", order_id: order.id,
    status, expires_at: new Date(Date.now() + 600000).toISOString(),
  });
  await page.route("**/api/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === "/api/products") return route.fulfill({ json: [product] });
    if (path === "/api/auth/login") return route.fulfill({ json: { accessToken: "test-token" } });
    expect(req.headers().authorization).toBe("Bearer test-token");
    if (path === "/api/customers/me") return route.fulfill({ json: { username: "user", email: "buyer@example.org" } });
    if (path === "/api/orders") {
      expect(req.postDataJSON()).toEqual({ items: [{ id: "p1", quantity: 1 }] });
      return route.fulfill({ status: 201, json: order });
    }
    if (path === "/api/orders/order") return route.fulfill({ json: { ...order, active_payment_id: String(attempt) } });
    if (path.endsWith("/qr")) return route.fulfill({ json: { qr_image: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" } });
    if (path === "/api/payments") {
      expect(req.postDataJSON().order_id).toBe(order.id);
      status = "pending";
      attempt++;
      return route.fulfill({ status: 201, json: {
        payment: payment(), qr_image: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
      }});
    }
    return route.fulfill({ json: payment() });
  });
  await begin(page, "bakong");
  await expect(page.getByAltText("Bakong payment QR code")).toBeVisible();
  await expect(page.getByText("QR valid for")).toBeVisible();
  await page.goto("/?order_id=order", { waitUntil: "domcontentloaded" });
  await expect(page.getByAltText("Bakong payment QR code")).toBeVisible();
  expect(attempt).toBe(1);
  status = "expired";
  await page.getByText(/Check payment/).click();
  await page.getByText("Create a new QR").click();
  await expect(page.getByAltText("Bakong payment QR code")).toBeVisible();
  expect(attempt).toBe(2);
  status = "paid";
  await page.getByText(/Check payment/).click();
  await expect(page.getByText(/Payment received/)).toBeVisible();
  await expect(page.getByText("Order confirmed")).toHaveCount(0);
  order.status = "PAID";
  await expect(page.getByText("Order confirmed")).toBeVisible({ timeout: 10000 });
  await page.reload();
  await expect(page.getByText("Order confirmed")).toBeVisible();
  await page.getByRole("button", { name: "Continue shopping" }).click();
  await expect(page.getByText("Add to bag").first()).toBeEnabled();
});

for (const mode of ["elements", "form", "embedded_page", "hosted_page"]) {
  test("Stripe test checkout renders " + mode, async ({ page }) => {
    test.skip(process.env.STRIPE_TEST !== "1", "Requires a configured test stack");
    const creation = page.waitForRequest(r => r.url().endsWith("/api/payments") && r.method() === "POST");
    const session = await begin(page, mode);
    expect(session.publishable_key.startsWith("pk_test_")).toBe(true);
    const request = await creation;
    try {
      if (mode === "hosted_page") {
        await page.waitForURL("https://checkout.stripe.com/**");
      } else {
        await expect(page.locator("#bag iframe").first()).toBeAttached({timeout: 30000});
      }
      await expect.poll(async () => {
        for (const frame of page.frames()) {
          if (await frame.locator("input:visible").first().isVisible().catch(() => false)) return true;
        }
        return false;
      }, { timeout: 40000 }).toBe(true);
    } finally {
      const close = await page.request.post(request.url() + "/" + session.payment.id + "/stripe/expire", {
        headers: { Authorization: await request.headerValue("authorization") },
      });
      expect(close.status()).toBe(200);
    }
  });
}

async function visibleField(page, selector) {
  let field;
  await expect.poll(async () => {
    for (const frame of page.frames()) {
      const candidate = frame.locator(selector).first();
      if (await candidate.isVisible().catch(() => false)) {
        field = candidate;
        return true;
      }
    }
    return false;
  }, {timeout: 30000}).toBe(true);
  return field;
}

for (const [mode, outcome, number] of [
  ["form", "success", "4242424242424242"],
  ["form", "decline", "4000000000000002"],
  ["elements", "success", "4242424242424242"],
  ["elements", "decline", "4000000000000002"],
  ["elements", "authentication", "4000002500003155"],
]) {
  test(mode + " card " + outcome, async ({ page }) => {
    test.skip(process.env.STRIPE_TEST !== "1", "Test keys only");
    const session = await begin(page, mode);
    expect(session.publishable_key.startsWith("pk_test_")).toBe(true);
    const email = await visibleField(page, 'input[name=email]');
    await email.fill("checkout@example.org");
    await email.press("Tab");
    if (mode === "elements") {
      const card = await visibleField(page, 'text="Card"');
      const field = card.locator('xpath=ancestor::html').locator('input[name=number]');
      await expect(async () => {
        if (!(await field.isVisible())) await card.click({timeout: 3000});
        await expect(field).toBeVisible({timeout: 3500});
      }).toPass({timeout: 25000});
    }
    const input = await visibleField(page, 'input[name=number]');
    await input.fill(number);
    await (await visibleField(page, 'input[name=expiry]')).fill("1234");
    await (await visibleField(page, 'input[name=cvc]')).fill("123");
    const country = await visibleField(page, 'select[name=country]');
    await country.selectOption("KH");
    if (mode === "form") {
      await expect(page.locator('[data-form-complete]')).toHaveAttribute("data-form-complete", "true", {timeout: 15000});
    }
    const pay = mode === "form"
      ? input.locator('xpath=ancestor::html').getByRole("button", { name: "Pay", exact: true })
      : page.getByRole("button", {name: /Pay securely/});
    await expect(pay).toBeEnabled({timeout: 20000});
    if (mode === "form") await pay.press("Enter");
    else await pay.click({timeout: 20000});
    if (outcome === "decline") {
      const message = mode === "form" ? input.locator('xpath=ancestor::html') : page.locator("#bag");
      await expect(message).toContainText(/declined/i, { timeout: 30000 });
      await page.getByText("Cancel Stripe checkout").click();
      await expect(page.getByText("Choose how to pay")).toBeVisible({ timeout: 15000 });
      return;
    }
    if (outcome === "authentication") {
      const challenge = await visibleField(page, "#test-source-authorize-3ds, button:has-text('Complete authentication')");
      await expect(challenge).toBeEnabled();
      await challenge.press("Enter");
    }
    await expect(page.getByText("Order confirmed")).toBeVisible({ timeout: 50000 });
    await expect(page.getByText(/Reference pi_/)).toBeVisible();
    await page.reload();
    await expect(page.getByText("Order confirmed")).toBeVisible();
  });
}
