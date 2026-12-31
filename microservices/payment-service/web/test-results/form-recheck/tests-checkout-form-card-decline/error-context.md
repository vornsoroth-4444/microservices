# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\checkout.spec.js >> form card decline
- Location: tests\checkout.spec.js:137:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('#bag')
Expected pattern: /declined/i
Received string:  "Order summary1Regular Useruser@istad.coMSI KATANA Gamming Laptop$1200.001 × $1200.00 = $1200.00Subtotal$1200.00ShippingOn usTotal$1200.00 USDPaymentPAY WITH STRIPEOrder total$1200.00 USDCancel Stripe checkout"
Timeout: 30000ms

Call log:
  - Expect "toContainText" locator('#bag') with timeout 30000ms
  - waiting for locator('#bag')
    62 × locator resolved to <aside id="bag" class="order-panels">…</aside>
       - unexpected value "Order summary1Regular Useruser@istad.coMSI KATANA Gamming Laptop$1200.001 × $1200.00 = $1200.00Subtotal$1200.00ShippingOn usTotal$1200.00 USDPaymentPAY WITH STRIPEOrder total$1200.00 USDCancel Stripe checkout"

```

```yaml
- complementary:
  - heading "Order summary" [level=2]
  - text: "1"
  - strong: Regular User
  - text: user@istad.co
  - img "MSI KATANA Gamming Laptop"
  - strong: MSI KATANA Gamming Laptop
  - text: $1200.00 1 × $1200.00 = $1200.00 Subtotal $1200.00 Shipping On us
  - strong: Total
  - strong: $1200.00 USD
  - region "Payment":
    - heading "Payment" [level=2]
    - text: PAY WITH STRIPE Order total
    - strong: $1200.00 USD
    - iframe
    - button "Cancel Stripe checkout"
```

# Test source

```ts
  62  |     return route.fulfill({ json: payment() });
  63  |   });
  64  |   await begin(page, "bakong");
  65  |   await expect(page.getByAltText("Bakong payment QR code")).toBeVisible();
  66  |   await expect(page.getByText("QR valid for")).toBeVisible();
  67  |   await page.goto("/?order_id=order", { waitUntil: "domcontentloaded" });
  68  |   await expect(page.getByAltText("Bakong payment QR code")).toBeVisible();
  69  |   expect(attempt).toBe(1);
  70  |   status = "expired";
  71  |   await page.getByText(/Check payment/).click();
  72  |   await page.getByText("Create a new QR").click();
  73  |   await expect(page.getByAltText("Bakong payment QR code")).toBeVisible();
  74  |   expect(attempt).toBe(2);
  75  |   status = "paid";
  76  |   await page.getByText(/Check payment/).click();
  77  |   await expect(page.getByText(/Payment received/)).toBeVisible();
  78  |   await expect(page.getByText("Order confirmed")).toHaveCount(0);
  79  |   order.status = "PAID";
  80  |   await expect(page.getByText("Order confirmed")).toBeVisible({ timeout: 10000 });
  81  |   await page.reload();
  82  |   await expect(page.getByText("Order confirmed")).toBeVisible();
  83  |   await page.getByRole("button", { name: "Continue shopping" }).click();
  84  |   await expect(page.getByText("Add to bag").first()).toBeEnabled();
  85  | });
  86  | 
  87  | for (const mode of ["elements", "form", "embedded_page", "hosted_page"]) {
  88  |   test("Stripe test checkout renders " + mode, async ({ page }) => {
  89  |     test.skip(process.env.STRIPE_TEST !== "1", "Requires a configured test stack");
  90  |     const creation = page.waitForRequest(r => r.url().endsWith("/api/payments") && r.method() === "POST");
  91  |     const session = await begin(page, mode);
  92  |     expect(session.publishable_key.startsWith("pk_test_")).toBe(true);
  93  |     const request = await creation;
  94  |     try {
  95  |       if (mode === "hosted_page") {
  96  |         await page.waitForURL("https://checkout.stripe.com/**");
  97  |       } else {
  98  |         await expect(page.locator("#bag iframe").first()).toBeAttached({timeout: 30000});
  99  |       }
  100 |       await expect.poll(async () => {
  101 |         for (const frame of page.frames()) {
  102 |           if (await frame.locator("input:visible").first().isVisible().catch(() => false)) return true;
  103 |         }
  104 |         return false;
  105 |       }, { timeout: 40000 }).toBe(true);
  106 |     } finally {
  107 |       const close = await page.request.post(request.url() + "/" + session.payment.id + "/stripe/expire", {
  108 |         headers: { Authorization: await request.headerValue("authorization") },
  109 |       });
  110 |       expect(close.status()).toBe(200);
  111 |     }
  112 |   });
  113 | }
  114 | 
  115 | async function visibleField(page, selector) {
  116 |   let field;
  117 |   await expect.poll(async () => {
  118 |     for (const frame of page.frames()) {
  119 |       const candidate = frame.locator(selector).first();
  120 |       if (await candidate.isVisible().catch(() => false)) {
  121 |         field = candidate;
  122 |         return true;
  123 |       }
  124 |     }
  125 |     return false;
  126 |   }, {timeout: 30000}).toBe(true);
  127 |   return field;
  128 | }
  129 | 
  130 | for (const [mode, outcome, number] of [
  131 |   ["form", "success", "4242424242424242"],
  132 |   ["form", "decline", "4000000000000002"],
  133 |   ["elements", "success", "4242424242424242"],
  134 |   ["elements", "decline", "4000000000000002"],
  135 |   ["elements", "authentication", "4000002500003155"],
  136 | ]) {
  137 |   test(mode + " card " + outcome, async ({ page }) => {
  138 |     test.skip(process.env.STRIPE_TEST !== "1", "Test keys only");
  139 |     const session = await begin(page, mode);
  140 |     expect(session.publishable_key.startsWith("pk_test_")).toBe(true);
  141 |     const email = await visibleField(page, 'input[name=email]');
  142 |     await email.fill("checkout@example.org");
  143 |     await email.press("Tab");
  144 |     if (mode === "elements") {
  145 |       const card = await visibleField(page, 'text="Card"');
  146 |       const field = card.locator('xpath=ancestor::html').locator('input[name=number]');
  147 |       await expect(async () => {
  148 |         if (!(await field.isVisible())) await card.click({timeout: 3000});
  149 |         await expect(field).toBeVisible({timeout: 3500});
  150 |       }).toPass({timeout: 25000});
  151 |     }
  152 |     const input = await visibleField(page, 'input[name=number]');
  153 |     await input.fill(number);
  154 |     await (await visibleField(page, 'input[name=expiry]')).fill("1234");
  155 |     await (await visibleField(page, 'input[name=cvc]')).fill("123");
  156 |     await (await visibleField(page, 'select[name=country]')).selectOption("KH");
  157 |     const pay = mode === "form"
  158 |       ? input.locator('xpath=ancestor::html').getByRole("button", { name: "Pay", exact: true })
  159 |       : page.getByRole("button", {name: /Pay securely/});
  160 |     await pay.click({timeout: 20000});
  161 |     if (outcome === "decline") {
> 162 |       await expect(page.locator("#bag")).toContainText(/declined/i, { timeout: 30000 });
      |                                          ^ Error: expect(locator).toContainText(expected) failed
  163 |       await page.getByText("Cancel Stripe checkout").click();
  164 |       await expect(page.getByText("Choose how to pay")).toBeVisible({ timeout: 15000 });
  165 |       return;
  166 |     }
  167 |     if (outcome === "authentication") {
  168 |       const challenge = await visibleField(page, "#test-source-authorize-3ds, button:has-text('Complete authentication')");
  169 |       await expect(challenge).toBeEnabled();
  170 |       await challenge.press("Enter");
  171 |     }
  172 |     await expect(page.getByText("Order confirmed")).toBeVisible({ timeout: 50000 });
  173 |     await expect(page.getByText(/Reference pi_/)).toBeVisible();
  174 |     await page.reload();
  175 |     await expect(page.getByText("Order confirmed")).toBeVisible();
  176 |   });
  177 | }
  178 | 
```