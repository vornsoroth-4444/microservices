# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\checkout.spec.js >> form card decline
- Location: tests\checkout.spec.js:137:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false

Call Log:
- Timeout 30000ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e3]:
    - banner [ref=e4]:
      - navigation "Shop" [ref=e5]:
        - link "Fieldnotes shop" [ref=e6] [cursor=pointer]:
          - /url: /
          - generic [ref=e7]: fieldnotes
        - group [ref=e11]:
          - generic "Payments" [ref=e12] [cursor=pointer]
        - link "Shop" [ref=e13] [cursor=pointer]:
          - /url: /
        - button "Regular · Sign out" [ref=e14] [cursor=pointer]:
          - generic [ref=e15]: Regular ·
          - text: Sign out
    - main [ref=e16]:
      - generic [ref=e18]:
        - generic [ref=e19]: Order D31FE334
        - heading "Checkout" [level=1] [ref=e20]
      - complementary [ref=e22]:
        - generic [ref=e23]:
          - generic [ref=e24]:
            - heading "Order summary" [level=2] [ref=e25]
            - generic [ref=e26]: "1"
          - generic [ref=e27]:
            - strong [ref=e28]: Regular User
            - generic [ref=e29]: user@istad.co
          - generic [ref=e31]:
            - img "MSI KATANA Gamming Laptop" [ref=e33]
            - generic [ref=e34]:
              - strong [ref=e35]: MSI KATANA Gamming Laptop
              - generic [ref=e36]: $1200.00
              - generic [ref=e37]: 1 × $1200.00 = $1200.00
          - generic [ref=e38]:
            - generic [ref=e39]:
              - generic [ref=e40]: Subtotal
              - generic [ref=e41]: $1200.00
            - generic [ref=e42]:
              - generic [ref=e43]: Shipping
              - generic [ref=e44]: On us
            - generic [ref=e45]:
              - strong [ref=e46]: Total
              - strong [ref=e47]: $1200.00 USD
        - region "Payment" [ref=e48]:
          - heading "Payment" [level=2] [ref=e49]
          - generic [ref=e50]:
            - generic [ref=e51]: PAY WITH STRIPE
            - generic [ref=e53]:
              - generic [ref=e54]: Order total
              - strong [ref=e55]: $1200.00 USD
            - iframe [active] [ref=e59]:
              - /baseURI: https://js.stripe.com/v3/elements-inner-habanero-0a61ed2a32be308c7f0867d812f9c532.html#__shared_params__[version]=endive&__shared_params__[light_experiment_assignments]=%7B%22token%22%3A%2232b1d20c-df9a-42fb-af4a-c9b8e0695a5b%22%2C%22assignments%22%3A%7B%7D%2C%22unqualifiedExperiments%22%3A%7B%22elements_google_pay_js_android_v2%22%3A0.01%7D%7D&wait=false&rtl=false&publicOptions[__customCheckout][expressCheckoutElementOptions][paymentMethods][googlePay]=never&publicOptions[__customCheckout][expressCheckoutElementOptions][__autoClose]=false&publicOptions[__customCheckout][billingAddressElementOptions][mode]=billing&publicOptions[__customCheckout][shippingAddressElementOptions][mode]=shipping&publicOptions[__customCheckout][taxIdElementOptions][visibility]=never&elementsInitSource=custom_checkout&elementId=paymentForm-3a316c47-2df8-44da-8202-46d2c2560bcf&componentName=paymentForm&keyMode=test&apiKey=pk_test_51UolN7CSwm4Vma6ja90YSf1hGe4KfQ3n5rJIM6bcWvaKlmuQYuFAsOjnVVyQgyfTb0neb3Af8o3Znv0ONKDWUdgf00tvA9bcpt&frameMessagingStrategy=direct&referrer=http%3A%2F%2Flocalhost%3A5173%2F%3Fpayment_id%3Da3fe6fbc-f287-4036-9af5-a1c7b4a886be&controllerId=__privateStripeController5181
              - generic [ref=f4e6]:
                - generic [ref=f4e9]:
                  - radiogroup [ref=f4e10]:
                    - radio "KH KHR 5,096,935.71" [checked] [ref=f4e11]
                    - generic [ref=f4e13]:
                      - img "KH" [ref=f4e16]
                      - generic [ref=f4e17]: KHR 5,096,935.71
                    - radio "US $1,200.00" [ref=f4e18]
                    - generic [ref=f4e20] [cursor=pointer]:
                      - img "US" [ref=f4e23]
                      - generic [ref=f4e24]: $1,200.00
                  - generic [ref=f4e25]: 1 USD = 4,247.4464 KHR
                - generic [ref=f4e33]:
                  - button "Pay securely with Link" [ref=f4e41] [cursor=pointer]:
                    - generic [ref=f4e42]:
                      - generic [ref=f4e43]: Pay securely with
                      - generic [ref=f4e47]:
                        - generic [ref=f4e48]: Pay with
                        - generic [ref=f4e55]: "0000"
                  - generic [ref=f4e60]: Or
                - group "Contact information" [ref=f4e64]:
                  - paragraph [ref=f4e65]: Contact information
                  - generic [ref=f4e72]:
                    - generic: Email
                    - textbox "Email" [ref=f4e77]:
                      - /placeholder: you@example.com
                      - text: checkout@example.org
                - group "Payment method" [ref=f4e83]:
                  - paragraph [ref=f4e84]: Payment method
                  - generic [ref=f4e87]:
                    - generic [ref=f4e93]:
                      - generic [ref=f4e94]: Card
                      - generic [ref=f4e106]:
                        - generic [ref=f4e107]:
                          - generic [ref=f4e109]:
                            - generic [ref=f4e111]:
                              - generic [aria-hidden]: Card number
                              - generic [ref=f4e113]:
                                - textbox "Card number" [required] [ref=f4e115]:
                                  - /placeholder: 1234 1234 1234 1234
                                  - text: 4000 0000 0000 0002
                                - generic:
                                  - generic:
                                    - button "Select Visa" [disabled]
                                - generic:
                                  - generic:
                                    - list [aria-hidden]:
                                      - listitem: Visa
                                      - listitem: Mastercard
                                      - listitem: UnionPay
                                      - listitem: Discover
                                    - generic [aria-hidden]:
                                      - paragraph [aria-hidden]: Supported cards include Visa, Mastercard, UnionPay, and Discover.
                                    - generic: Current card brand is Visa.
                            - generic [ref=f4e118]:
                              - generic [aria-hidden]: Expiration (MM/YY)
                              - textbox "Expiration (MM/YY)" [required] [ref=f4e122]:
                                - /placeholder: MM / YY
                                - text: 12 / 34
                            - generic [ref=f4e125]:
                              - generic [aria-hidden]: Security code
                              - generic [ref=f4e127]:
                                - textbox "Security code" [active] [required] [ref=f4e129]:
                                  - /placeholder: CVC
                                  - text: "123"
                                - generic:
                                  - generic [aria-hidden]: 3-digit code on back of card
                                  - generic:
                                    - generic:
                                      - img "Credit or debit card CVC/CVV"
                          - generic [ref=f4e138]:
                            - generic [aria-hidden]: Country
                            - combobox "Country" [required] [ref=f4e141] [cursor=pointer]:
                              - option "Select" [disabled]
                              - option "Afghanistan"
                              - option "Åland Islands"
                              - option "Albania"
                              - option "Algeria"
                              - option "Andorra"
                              - option "Angola"
                              - option "Anguilla"
                              - option "Antarctica"
                              - option "Antigua & Barbuda"
                              - option "Argentina"
                              - option "Armenia"
                              - option "Aruba"
                              - option "Ascension Island"
                              - option "Australia"
                              - option "Austria"
                              - option "Azerbaijan"
                              - option "Bahamas"
                              - option "Bahrain"
                              - option "Bangladesh"
                              - option "Barbados"
                              - option "Belarus"
                              - option "Belgium"
                              - option "Belize"
                              - option "Benin"
                              - option "Bermuda"
                              - option "Bhutan"
                              - option "Bolivia"
                              - option "Bosnia & Herzegovina"
                              - option "Botswana"
                              - option "Bouvet Island"
                              - option "Brazil"
                              - option "British Indian Ocean Territory"
                              - option "British Virgin Islands"
                              - option "Brunei"
                              - option "Bulgaria"
                              - option "Burkina Faso"
                              - option "Burundi"
                              - option "Cambodia" [selected]
                              - option "Cameroon"
                              - option "Canada"
                              - option "Cape Verde"
                              - option "Caribbean Netherlands"
                              - option "Cayman Islands"
                              - option "Central African Republic"
                              - option "Chad"
                              - option "Chile"
                              - option "China"
                              - option "Colombia"
                              - option "Comoros"
                              - option "Congo - Brazzaville"
                              - option "Congo - Kinshasa"
                              - option "Cook Islands"
                              - option "Costa Rica"
                              - option "Côte d’Ivoire"
                              - option "Croatia"
                              - option "Curaçao"
                              - option "Cyprus"
                              - option "Czechia"
                              - option "Denmark"
                              - option "Djibouti"
                              - option "Dominica"
                              - option "Dominican Republic"
                              - option "Ecuador"
                              - option "Egypt"
                              - option "El Salvador"
                              - option "Equatorial Guinea"
                              - option "Eritrea"
                              - option "Estonia"
                              - option "Eswatini"
                              - option "Ethiopia"
                              - option "Falkland Islands"
                              - option "Faroe Islands"
                              - option "Fiji"
                              - option "Finland"
                              - option "France"
                              - option "French Guiana"
                              - option "French Polynesia"
                              - option "French Southern Territories"
                              - option "Gabon"
                              - option "Gambia"
                              - option "Georgia"
                              - option "Germany"
                              - option "Ghana"
                              - option "Gibraltar"
                              - option "Greece"
                              - option "Greenland"
                              - option "Grenada"
                              - option "Guadeloupe"
                              - option "Guam"
                              - option "Guatemala"
                              - option "Guernsey"
                              - option "Guinea"
                              - option "Guinea-Bissau"
                              - option "Guyana"
                              - option "Haiti"
                              - option "Honduras"
                              - option "Hong Kong SAR China"
                              - option "Hungary"
                              - option "Iceland"
                              - option "India"
                              - option "Indonesia"
                              - option "Iraq"
                              - option "Ireland"
                              - option "Isle of Man"
                              - option "Israel"
                              - option "Italy"
                              - option "Jamaica"
                              - option "Japan"
                              - option "Jersey"
                              - option "Jordan"
                              - option "Kazakhstan"
                              - option "Kenya"
                              - option "Kiribati"
                              - option "Kosovo"
                              - option "Kuwait"
                              - option "Kyrgyzstan"
                              - option "Laos"
                              - option "Latvia"
                              - option "Lebanon"
                              - option "Lesotho"
                              - option "Liberia"
                              - option "Libya"
                              - option "Liechtenstein"
                              - option "Lithuania"
                              - option "Luxembourg"
                              - option "Macao SAR China"
                              - option "Madagascar"
                              - option "Malawi"
                              - option "Malaysia"
                              - option "Maldives"
                              - option "Mali"
                              - option "Malta"
                              - option "Martinique"
                              - option "Mauritania"
                              - option "Mauritius"
                              - option "Mayotte"
                              - option "Mexico"
                              - option "Moldova"
                              - option "Monaco"
                              - option "Mongolia"
                              - option "Montenegro"
                              - option "Montserrat"
                              - option "Morocco"
                              - option "Mozambique"
                              - option "Myanmar (Burma)"
                              - option "Namibia"
                              - option "Nauru"
                              - option "Nepal"
                              - option "Netherlands"
                              - option "New Caledonia"
                              - option "New Zealand"
                              - option "Nicaragua"
                              - option "Niger"
                              - option "Nigeria"
                              - option "Niue"
                              - option "North Macedonia"
                              - option "Norway"
                              - option "Oman"
                              - option "Pakistan"
                              - option "Palestinian Territories"
                              - option "Panama"
                              - option "Papua New Guinea"
                              - option "Paraguay"
                              - option "Peru"
                              - option "Philippines"
                              - option "Pitcairn Islands"
                              - option "Poland"
                              - option "Portugal"
                              - option "Puerto Rico"
                              - option "Qatar"
                              - option "Réunion"
                              - option "Romania"
                              - option "Russia"
                              - option "Rwanda"
                              - option "Samoa"
                              - option "San Marino"
                              - option "São Tomé & Príncipe"
                              - option "Saudi Arabia"
                              - option "Senegal"
                              - option "Serbia"
                              - option "Seychelles"
                              - option "Sierra Leone"
                              - option "Singapore"
                              - option "Sint Maarten"
                              - option "Slovakia"
                              - option "Slovenia"
                              - option "Solomon Islands"
                              - option "Somalia"
                              - option "South Africa"
                              - option "South Georgia & South Sandwich Islands"
                              - option "South Korea"
                              - option "South Sudan"
                              - option "Spain"
                              - option "Sri Lanka"
                              - option "St. Barthélemy"
                              - option "St. Helena"
                              - option "St. Kitts & Nevis"
                              - option "St. Lucia"
                              - option "St. Martin"
                              - option "St. Pierre & Miquelon"
                              - option "St. Vincent & Grenadines"
                              - option "Sudan"
                              - option "Suriname"
                              - option "Svalbard & Jan Mayen"
                              - option "Sweden"
                              - option "Switzerland"
                              - option "Taiwan"
                              - option "Tajikistan"
                              - option "Tanzania"
                              - option "Thailand"
                              - option "Timor-Leste"
                              - option "Togo"
                              - option "Tokelau"
                              - option "Tonga"
                              - option "Trinidad & Tobago"
                              - option "Tristan da Cunha"
                              - option "Tunisia"
                              - option "Türkiye"
                              - option "Turkmenistan"
                              - option "Turks & Caicos Islands"
                              - option "Tuvalu"
                              - option "Uganda"
                              - option "Ukraine"
                              - option "United Arab Emirates"
                              - option "United Kingdom"
                              - option "United States"
                              - option "Uruguay"
                              - option "Uzbekistan"
                              - option "Vanuatu"
                              - option "Vatican City"
                              - option "Venezuela"
                              - option "Vietnam"
                              - option "Wallis & Futuna"
                              - option "Western Sahara"
                              - option "Yemen"
                              - option "Zambia"
                              - option "Zimbabwe"
                        - generic [ref=f4e151]:
                          - checkbox "Save my information for faster checkout" [ref=f4e155]
                          - generic [ref=f4e156]: Save my information for faster checkout
                    - textbox [ref=f4e157]
                    - paragraph [ref=f4e158]: "Payment amount: KHR 5,096,935.71"
                    - paragraph [ref=f4e159]: "Currency: khr"
                - generic [ref=f4e160]:
                  - button "Expand order summary" [disabled] [ref=f4e162]:
                    - paragraph [ref=f4e164]: Total due
                    - paragraph [ref=f4e166]: KHR 5,096,935.71
                  - button "Pay" [ref=f4e169] [cursor=pointer]
          - button "Cancel Stripe checkout" [ref=e60] [cursor=pointer]
      - generic [ref=e61]:
        - generic [ref=e62]:
          - generic [ref=e63]: ✳
          - strong [ref=e64]: Made to last
          - generic [ref=e65]: Quality over quantity, every time.
        - generic [ref=e66]:
          - generic [ref=e67]: ↗
          - strong [ref=e68]: Free shipping
          - generic [ref=e69]: A little something from us to you.
        - generic [ref=e70]:
          - generic [ref=e71]: ♡
          - strong [ref=e72]: Easy returns
          - generic [ref=e73]: 30 days to make up your mind.
    - contentinfo [ref=e74]:
      - link "fieldnotes" [ref=e75] [cursor=pointer]:
        - /url: "#shop"
      - generic [ref=e80]: © 2026 Fieldnotes Supply Co.
  - iframe [ref=e81]:
    - /baseURI: https://js.stripe.com/v3/elements-inner-easel-c6314be48333a39bc280b3bec8508f5a.html#__shared_params__[version]=endive&__shared_params__[light_experiment_assignments]=%7B%22token%22%3A%2232b1d20c-df9a-42fb-af4a-c9b8e0695a5b%22%2C%22assignments%22%3A%7B%7D%2C%22unqualifiedExperiments%22%3A%7B%22elements_google_pay_js_android_v2%22%3A0.01%7D%7D&wait=false&checkoutSessionId=cs_test_a0RSElnzFmUppzJM0nyR02nZZ1yZvbrAOrG1C2gYfYYMlbX2cInB0wjByf&deferredIntentMode=payment&rtl=false&stripeJsFirstCreatedLatency=2557&initialOuterHeight=720&initialOuterWidth=1280&stripeJsInstanceCount=1&elementsInstanceCount=1&elementId=easel-c272f110-a7b5-42f5-9c7b-aac4c3053057&componentName=easel&keyMode=test&apiKey=pk_test_51UolN7CSwm4Vma6ja90YSf1hGe4KfQ3n5rJIM6bcWvaKlmuQYuFAsOjnVVyQgyfTb0neb3Af8o3Znv0ONKDWUdgf00tvA9bcpt&frameMessagingStrategy=postMessage&referrer=http%3A%2F%2Flocalhost%3A5173%2F%3Fpayment_id%3Da3fe6fbc-f287-4036-9af5-a1c7b4a886be&controllerId=__privateStripeController5181
    - button "Open Stripe Developer Tools" [ref=f5e5] [cursor=pointer]:
      - banner [ref=f5e8]
```

# Test source

```ts
  26  |   await page.getByText("Continue to payment").click();
  27  |   const response = await created;
  28  |   expect(response.status()).toBe(201);
  29  |   return hosted || response.json();
  30  | }
  31  | 
  32  | test("sign in, order by product ID, renew KHQR and wait for Spring confirmation", async ({ page }) => {
  33  |   const product = { id: "p1", sku: "tote", name: "Tote", price: "28.00", quantity: 2 };
  34  |   const order = { id: "order", total_amount: "28.00", status: "PENDING", items: [{ ...product, quantity: 1 }] };
  35  |   let status = "pending";
  36  |   let attempt = 0;
  37  |   const payment = () => ({
  38  |     id: String(attempt), method: "bakong", amount: "28.00", currency: "USD", order_id: order.id,
  39  |     status, expires_at: new Date(Date.now() + 600000).toISOString(),
  40  |   });
  41  |   await page.route("**/api/**", async route => {
  42  |     const req = route.request();
  43  |     const path = new URL(req.url()).pathname;
  44  |     if (path === "/api/products") return route.fulfill({ json: [product] });
  45  |     if (path === "/api/auth/login") return route.fulfill({ json: { accessToken: "test-token" } });
  46  |     expect(req.headers().authorization).toBe("Bearer test-token");
  47  |     if (path === "/api/customers/me") return route.fulfill({ json: { username: "user", email: "buyer@example.org" } });
  48  |     if (path === "/api/orders") {
  49  |       expect(req.postDataJSON()).toEqual({ items: [{ id: "p1", quantity: 1 }] });
  50  |       return route.fulfill({ status: 201, json: order });
  51  |     }
  52  |     if (path === "/api/orders/order") return route.fulfill({ json: { ...order, active_payment_id: String(attempt) } });
  53  |     if (path.endsWith("/qr")) return route.fulfill({ json: { qr_image: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" } });
  54  |     if (path === "/api/payments") {
  55  |       expect(req.postDataJSON().order_id).toBe(order.id);
  56  |       status = "pending";
  57  |       attempt++;
  58  |       return route.fulfill({ status: 201, json: {
  59  |         payment: payment(), qr_image: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
  60  |       }});
  61  |     }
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
> 126 |   }, {timeout: 30000}).toBe(true);
      |                        ^ Error: expect(received).toBe(expected) // Object.is equality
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
  162 |       await expect(page.locator("#bag")).toContainText(/declined/i, { timeout: 30000 });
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