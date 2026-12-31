# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\checkout.spec.js >> form card success
- Location: tests\checkout.spec.js:137:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Order confirmed')
Expected: visible
Timeout: 50000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Order confirmed') with timeout 50000ms
  - waiting for getByText('Order confirmed')

```

```yaml
- banner:
  - navigation "Shop":
    - link "Fieldnotes shop":
      - /url: /
      - text: fieldnotes
    - group: Payments
    - link "Shop":
      - /url: /
    - button "Regular · Sign out"
- main:
  - text: Order 43072FF4
  - heading "Checkout" [level=1]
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
  - text: ✳
  - strong: Made to last
  - text: Quality over quantity, every time. ↗
  - strong: Free shipping
  - text: A little something from us to you. ♡
  - strong: Easy returns
  - text: 30 days to make up your mind.
- contentinfo:
  - link "fieldnotes":
    - /url: "#shop"
  - text: © 2026 Fieldnotes Supply Co.
- iframe
```

# Test source

```ts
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
  156 |     const country = await visibleField(page, 'select[name=country]');
  157 |     await country.selectOption("KH");
  158 |     await country.press("Tab");
  159 |     const pay = mode === "form"
  160 |       ? input.locator('xpath=ancestor::html').getByRole("button", { name: "Pay", exact: true })
  161 |       : page.getByRole("button", {name: /Pay securely/});
  162 |     await expect(pay).toBeEnabled({timeout: 20000});
  163 |     await pay.click({timeout: 20000});
  164 |     if (outcome === "decline") {
  165 |       const message = mode === "form" ? input.locator('xpath=ancestor::html') : page.locator("#bag");
  166 |       await expect(message).toContainText(/declined/i, { timeout: 30000 });
  167 |       await page.getByText("Cancel Stripe checkout").click();
  168 |       await expect(page.getByText("Choose how to pay")).toBeVisible({ timeout: 15000 });
  169 |       return;
  170 |     }
  171 |     if (outcome === "authentication") {
  172 |       const challenge = await visibleField(page, "#test-source-authorize-3ds, button:has-text('Complete authentication')");
  173 |       await expect(challenge).toBeEnabled();
  174 |       await challenge.press("Enter");
  175 |     }
> 176 |     await expect(page.getByText("Order confirmed")).toBeVisible({ timeout: 50000 });
      |                                                     ^ Error: expect(locator).toBeVisible() failed
  177 |     await expect(page.getByText(/Reference pi_/)).toBeVisible();
  178 |     await page.reload();
  179 |     await expect(page.getByText("Order confirmed")).toBeVisible();
  180 |   });
  181 | }
  182 | 
```