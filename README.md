# Fieldnotes checkout

This repository runs the React shop, one FastAPI Payment service, and four Spring Boot services together. The existing IAM, Customer and Order projects remain in the Gradle composite. The new Product service reads MongoDB product documents. The shop uses USD.

## Start the local stack

Install JDK 25 and Docker Desktop with Linux containers. Use PowerShell at the root of the repository. The wrapper builds the executable Spring jars that Compose mounts read-only. Rebuild them after Java changes and recreate the affected service.

```powershell
.\gradlew.bat :microservices:order-service:order-service-main:bootJar :microservices:customer-service:customer-service-main:bootJar :microservices:iam-service:iam-main:bootJar :microservices:product-service:bootJar
Copy-Item .env.example .env.checkout
Copy-Item microservices/payment-service/.env.example microservices/payment-service/.env
```

Copy the example files only on first setup. The root `.env.checkout` keeps this stack separate from the existing Java `.env`. Set `CHECKOUT_DB_PASSWORD` and `CHECKOUT_SECRET` to two different random hex strings. For each value run `[guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")`. Keep the database password stable while using the same volume.

In `microservices/payment-service/.env` fill in the Bakong account, registered email, token, merchant name, city and API URL for the same environment. Use your test account for development. Set the Stripe test secret key, publishable key and webhook signing secret. Keep the private files out of source control. Compose overrides database and service URLs. The browser receives the publishable key and its session-specific client secret only.

For local Stripe events, run the following in a separate terminal with the Stripe CLI signed into the same sandbox. Put the displayed signing secret in `STRIPE_WEBHOOK_SECRET` before starting the API. Keep the listener running while testing.

```powershell
stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed --forward-to http://127.0.0.1:8000/api/payments/webhooks/stripe
```

```powershell
docker compose --env-file .env.checkout up -d --build
docker compose --env-file .env.checkout ps
docker compose --env-file .env.checkout logs --tail 30 iam customer product order api
```

Wait for the Spring applications to finish starting. Open [the shop](http://localhost:5173) and [FastAPI docs](http://localhost:8000/docs). Use the local IAM seed account `user` with the development password in [InitCore.java](microservices/iam-service/iam-main/src/main/java/kh/edu/istad/platform/iam/init/InitCore.java). This is a development stack with seeded accounts. Only the shop and FastAPI bind to host loopback. Do not expose the seed accounts or service ports publicly.

Choose **Sign in**, **Add to bag**, **Place order**, a payment method, and **Continue to payment**. Use the tote for card tests and the one-cent bottle for KHQR. The receipt shows the order number, items and paid total. **Payments** reopens your last 20 attempts. A refreshed Stripe checkout waits for confirmation. Cancel it to close the open session and choose another method on the same order. An active bank QR stays reserved until the bank confirms its outcome.

After changing credentials, run `docker compose --env-file .env.checkout up -d --force-recreate api`. Stop with `docker compose --env-file .env.checkout down`. Data stays in the project-specific volumes. Compose initializes fresh databases using [the existing PostgreSQL scripts](deployment/postgres/init_db). The API uses `checkout_payments` and `checkout_bakong_checks`, leaving previous standalone tables alone.

## Products and services

Edit [products.json](microservices/product-service/src/main/resources/products.json) before first startup. Product seeds the empty `db_product.products` collection. To add an item later, run `docker compose --env-file .env.checkout exec mongo mongosh db_product` and insert a document like this one. Use a unique UUID string for `_id`, a positive USD Decimal128 price with up to two decimals and a SKU matching an illustration.

```javascript
db.products.insertOne({
  _id: "10000000-0000-4000-8000-000000000004",
  sku: "tote", name: "Market Tote", price: NumberDecimal("18.50"),
  category: "Bags", color: "sage", detail: "Cotton canvas, 12L"
})
```

| Service | Internal address | Responsibility |
| --- | --- | --- |
| IAM | iam:9000 | REST login and RSA signing keys at `/oauth2/jwks` |
| Product | product:9093 | `GET /api/products` and `GET /api/products/{id}` |
| Customer | customer:9091 | Loads a MongoDB customer by IAM subject UUID and provisions an active profile on first use. Existing profiles with unrelated UUIDs remain separate. |
| Order | order:9092 | Looks up product prices, stores line snapshots and the total in one transaction, and accepts an idempotent paid receipt |
| Payment | api:8000 | Verifies IAM JWTs and ownership, coordinates checkout, stores each attempt and delivers confirmed payments |
| Website | web:80 | React storefront and Stripe components |

To use already running Spring applications, run the same updated jars locally. Set the same `CHECKOUT_SECRET` in Customer, Order and FastAPI. Configure `PRODUCT_URL` for Order, `CUSTOMER_MONGODB_URI` for Customer and `PRODUCT_MONGODB_URI` for Product. Set the normal Spring datasource, R2DBC and Liquibase connection properties to your databases. Order's original Liquibase scripts expect the PostgreSQL role `iteuser`. Set `IAM_URL`, `IAM_ISSUER`, `CUSTOMER_URL`, `PRODUCT_URL`, `ORDER_URL` and `DATABASE_URL` in the payment environment. The issuer must match IAM's `OAUTH2_ISSUER`. With Python 3.13 and Node 22 or later, run the following in separate terminals.

```powershell
Set-Location microservices/payment-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

```powershell
Set-Location microservices/payment-service/web
npm ci
npm run dev
```

## Example requests

PowerShell 7, using the same customer as the shop. These commands create an actual order in the selected environment. Choose only one payment request per pending order.

```powershell
$api = 'http://localhost:8000/api'
$credentials = @{username='user'; password=(Read-Host -MaskInput 'IAM password')} | ConvertTo-Json
$login = Invoke-RestMethod "$api/auth/login" -Method Post -ContentType application/json -Body $credentials
$headers = @{Authorization="Bearer $($login.accessToken)"}
$products = Invoke-RestMethod "$api/products"
Invoke-RestMethod "$api/customers/me" -Headers $headers
$cart = @{items=@(@{id=$products[0].id;quantity=1})} | ConvertTo-Json -Depth 4
$order = Invoke-RestMethod "$api/orders" -Method Post -Headers $headers -ContentType application/json -Body $cart
$body = @{order_id=$order.id; method='BAKONG'} | ConvertTo-Json
# For Stripe use the following body instead.
# $body = @{order_id=$order.id; method='STRIPE'; ui_mode='elements'} | ConvertTo-Json
$result = Invoke-RestMethod "$api/payments" -Method Post -Headers $headers -ContentType application/json -Body $body
$path = "$api/payments/$($result.payment.id)"
if ($result.payment.method -eq 'bakong') {
  Invoke-WebRequest "$path/qr" -Headers ($headers + @{Accept='image/png'}) -OutFile checkout.png
  Invoke-RestMethod "$path/check" -Method Post -Headers $headers
}
Invoke-RestMethod $path -Headers $headers
Invoke-RestMethod "$api/orders/$($order.id)" -Headers $headers
Invoke-RestMethod "$api/payments" -Headers $headers
```

The API rejects browser-supplied owner, amount and currency fields. Payment status values on the wire are `pending`, `paid`, `failed` and `expired`. Spring orders use uppercase states. Missing credentials return 401, another customer's payment returns 404, a second active or paid attempt returns 409, an unavailable QR returns 410 and invalid input returns 422. The optional `POST /api/payments/{id}/stripe/expire` checks the provider before releasing a pending session.

## Confirmation and retries

- The API validates RS256, issuer, expiry, issued-at time, token ID and the IAM UUID subject. IAM's REST tokens have no audience. Only trusted server calls carry the shared checkout key. Keep internal services private and use TLS outside local development.
- Order reads prices from Product and persists an immutable USD total. FastAPI fetches the order with the verified customer UUID. A PostgreSQL partial unique index reserves each order before contacting the provider. The payment UUID is Stripe's idempotency key.
- [KHQR generation](microservices/payment-service/app/services/khqr.py) builds TLV, CRC-16 and the MD5 lookup identifier directly. The [Bakong client](microservices/payment-service/app/clients/bakong.py) implements all ten [Bakong operations](https://api-bakong.nbc.gov.kh/document) and retries once after renewal on HTTP 401. The server batches up to 50 due digests and budgets 100 calls per Cambodia calendar day. The default interval is 120 seconds. Website polling reads PostgreSQL. The receiver, currency and amount must match. A lookup outage leaves the attempt pending, including after the ten-minute countdown. A confirmed unpaid expiry permits a new QR.
- `POST /api/payments/webhooks/stripe` verifies the raw body and Stripe signature without JWT. Only matching paid sessions with the correct amount and currency settle. Browser returns never set payment status. A test-key-only recovery worker can replay missed Stripe events from the sandbox. Live mode requires webhook delivery.
- Confirmed payments stay in PostgreSQL until Order acknowledges the same payment UUID, owner, currency and amount. The delivery worker retries after outages. Order transitions once and accepts repeated delivery of the same receipt. A pending Stripe session can be closed and a failed or expired payment retried.

## Stripe UI comparison

Checkout Sessions use `2026-03-25.dahlia` by default.

| Mode | Hosting | Customization | Good fit |
| --- | --- | --- | --- |
| hosted_page | Stripe redirect | Branding and Checkout settings | Quick setup and a separate checkout page |
| embedded_page | Shop embeds full Stripe Checkout | Shop layout around the embedded page and Stripe branding | Full Checkout without leaving the website |
| form | Shop embeds Stripe CheckoutForm | Shop summary and layout around a prebuilt form | A compact checkout with little form code |
| elements | Shop renders Stripe Elements | Custom layout, styling, submission and messaging | Default page with the order summary and KHQR choice |

## Verification

Run from the repository root with the stack running. The API tests use disposable PostgreSQL schemas, mocked provider responses and signed webhook payloads.

```powershell
docker compose --env-file .env.checkout run --rm --no-deps -v "${PWD}/microservices/payment-service/tests:/service/tests:ro" -v "${PWD}/microservices/payment-service/app:/service/app:ro" api python -m unittest discover -s tests
Set-Location microservices/payment-service/web
npm ci
npm run build
$env:CHROME_CHANNEL='chrome'
npx playwright test
```

To enable the real Stripe sandbox tests, set `$env:STRIPE_TEST='1'`, `$env:STORE_USERNAME='user'` and `$env:STORE_PASSWORD=Read-Host -MaskInput 'IAM password'` before running Playwright. Use test keys and a running Stripe CLI listener. The suite checks the four interfaces, a successful card, a decline and a 3D Secure challenge. See [Stripe test cards](https://docs.stripe.com/testing). Use a future expiry and any three-digit CVC.

For real-bank acceptance, configure a production merchant account and token, generate a one-cent bottle order, check the amount and payee in your bank app, and authorize the transfer yourself. Verify the matching transaction reference and the PAID receipt. A generated or decoded QR alone does not verify a transfer.
