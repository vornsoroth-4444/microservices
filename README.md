# Fieldnotes checkout

This repository runs the React shop, one FastAPI Payment service, and four Spring Boot services together. The existing IAM, Customer and Order projects remain in the Gradle composite. The Product service reads a PostgreSQL catalog. Customer profiles use MongoDB. The shop uses USD. Work in [microservices/payment-service](microservices/payment-service) for both the API and the website. The standalone FastAPI project does not need to be running.

## Start the local stack

Install JDK 25 and Docker Desktop with Linux containers. Use PowerShell at the root of the repository. The wrapper builds the executable Spring jars that Compose mounts read-only. Rebuild them after Java changes and recreate the affected service.

```powershell
.\gradlew.bat :microservices:order-service:order-service-main:bootJar :microservices:customer-service:customer-service-main:bootJar :microservices:iam-service:iam-main:bootJar :microservices:product-service:bootJar
if (!(Test-Path .env.checkout)) { Copy-Item .env.example .env.checkout }
if (!(Test-Path microservices/payment-service/.env)) { Copy-Item microservices/payment-service/.env.example microservices/payment-service/.env }
```

Copy the example files only on first setup. The root `.env.checkout` keeps this stack separate from the existing Java `.env`. Set `CHECKOUT_DB_PASSWORD` and `CHECKOUT_SECRET` to two different random hex strings. For each value run `[guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")`. Keep the database password stable while using the same volume.

**New checkout installs** can leave the three `PRODUCT_DATABASE_*` lines as supplied. On a fresh volume, Compose creates [a small catalog](deployment/checkout/catalog.sql) in its private `ecom_db`. Use the tote for Stripe tests and the $0.01 item for KHQR. An older checkout volume with no `ecom_db` can be initialized once with `Get-Content -Raw deployment/checkout/catalog.sql | docker compose --env-file .env.checkout exec -T postgres psql -U iteuser -d postgres` after starting PostgreSQL. Never run the seed script against an existing catalog.

**Existing e-commerce installs** can keep using their own database. Set `PRODUCT_DATABASE_URL=r2dbc:postgresql://host.docker.internal:5433/ecom_db` and supply its own `PRODUCT_DATABASE_USER` and `PRODUCT_DATABASE_PASSWORD` in `.env.checkout`. This is also the fallback address for older configurations without a URL. Start that database first. The catalog needs SELECT on `public.product_tbl` and `public.category_tbl`. To manage products, also grant INSERT and UPDATE on `public.product_tbl` and USAGE on its ID sequence. The seed script only runs inside the checkout PostgreSQL container.

In `microservices/payment-service/.env` fill in the Bakong account, registered email, token, merchant name, city and API URL for the same environment. Use your test account for development. Set the Stripe test secret key, publishable key and webhook signing secret. Keep the private files out of source control. Compose overrides database and service URLs. The browser receives the publishable key and its session-specific client secret only.

For local Stripe events, run the following in a separate terminal with the Stripe CLI signed into the same sandbox. Put the displayed signing secret in `STRIPE_WEBHOOK_SECRET` before starting the API. Keep the listener running while testing.

```powershell
stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed --forward-to http://127.0.0.1:8000/api/payments/webhooks/stripe
```

```powershell
docker compose --env-file .env.checkout up -d --build --wait --wait-timeout 240
docker compose --env-file .env.checkout ps
docker compose --env-file .env.checkout logs --tail 30 iam customer product order api
```

Compose waits for [readiness](http://localhost:8000/ready) before starting the shop. This checks PostgreSQL, IAM's signing keys and the Spring health endpoints. It makes no payment provider requests. Open [the shop](http://localhost:5173) and [FastAPI docs](http://localhost:8000/docs). Use the local IAM seed account `user` with the development password in [InitCore.java](microservices/iam-service/iam-main/src/main/java/kh/edu/istad/platform/iam/init/InitCore.java). This is a development stack with seeded accounts. Only the shop and FastAPI bind to host loopback. Do not expose the seed accounts or service ports publicly.

The shop sign-in screen also offers Google and GitHub through the existing IAM service. The shop starts OAuth at IAM, then IAM returns its signed token to the shop callback. The browser removes the token from the URL before loading the customer profile. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in the IAM service environment. Use `localhost` for both the shop and IAM URLs so the temporary return cookie is shared across their ports. The Payment API reads signing keys from the same IAM instance.

Choose **Sign in**, **Add to bag**, **Place order**, a payment method, and **Continue to payment**. Only items with positive available stock can be added to the bag. The receipt shows the order number, items and paid total. **Payments** reopens your last 20 attempts. A refreshed Stripe checkout waits for confirmation. Cancel it to close the open session and choose another method on the same order. An active bank QR stays reserved until the bank confirms its outcome.

After changing credentials, run `docker compose --env-file .env.checkout up -d --force-recreate api`. Stop with `docker compose --env-file .env.checkout down`. Data stays in the project-specific volumes. Compose initializes fresh databases using [the existing PostgreSQL scripts](deployment/postgres/init_db). The API uses `checkout_payments` and `checkout_bakong_checks`, leaving previous standalone tables alone.

### Find the checkout payments in DataGrip or pgAdmin

For the `ite-postgres` configuration below, connect to `127.0.0.1`, port `9543`, database `db_payment`, user `iteuser`. Use the password for that PostgreSQL server. Select the `public` schema and refresh **Tables** to see `checkout_payments`. The bundled PostgreSQL server remains internal to Compose for Spring services.

### Connect payments to an existing PostgreSQL server

The optional `PAYMENT_DATABASE_URL` in the root `.env.checkout` controls only the FastAPI container. When blank, FastAPI uses the bundled PostgreSQL server. For the existing `ite-postgres` container published on port 9543, start it first and set the following value using your URL-encoded password.

```dotenv
PAYMENT_DATABASE_URL=postgresql+asyncpg://iteuser:YOUR_URL_ENCODED_PASSWORD@host.docker.internal:9543/db_payment
```

Use `localhost` in place of `host.docker.internal` for DataGrip or for `DATABASE_URL` in `microservices/payment-service/.env` when running Python directly on Windows. Apply a connection change with `docker compose --env-file .env.checkout up -d --no-deps --force-recreate --wait api`. Changing the URL alone does not copy payment history. Before switching a populated installation, pause the API and migrate `checkout_payments`, `checkout_bakong_checks` and the daily counts in `bakong_daily_usage`. Spring Order continues to use its own database.

View integrated payments in `db_payment` with this query. The standalone application's `payments` and `service_payments` tables stay separate.

```sql
SELECT id, order_id, amount, currency, method, status, transaction_reference, created_at
FROM public.checkout_payments
ORDER BY created_at DESC;
```

For the bundled server, you can inspect recent attempts directly in PowerShell without publishing another database port.

```powershell
docker compose --env-file .env.checkout exec -T postgres psql -U iteuser -d db_payment -c "SELECT id, order_id, amount, currency, status, synced, created_at FROM public.checkout_payments WHERE method='stripe' ORDER BY created_at DESC LIMIT 10"
```

Each checkout attempt has its own row. Match the first eight characters of `order_id` to the order number on the website. A cancelled Stripe session shows as `expired`. To retry, sign in with the same account, open **Payments**, select the order and choose **Choose payment method**. A settled payment shows `paid` and `synced = true` after the Order service acknowledges it.

## Products and services

The Product service reads product_tbl and category_tbl on each request. The shop uses the stored name, description, price, category, thumbnail and available quantity. Set PRODUCT_IMAGE_BASE_URL to the public HTTPS folder for relative filenames. Without a usable image the card displays a missing-photo message.

Sign in as the local `admin` account using the development password in [InitCore.java](microservices/iam-service/iam-main/src/main/java/kh/edu/istad/platform/iam/init/InitCore.java). Open [Manage products](http://localhost:5173/#admin) to search by name or SKU, filter by category and stock, and add or edit products. Saves update the connected ecom_db immediately. If another editor has changed a product, close the editor, refresh the catalog and review the new values before saving again.

Use a name, a positive USD price and a nonnegative stock count. Clear **Allow purchases when in stock** to pause a product. A paused product stays visible in the shop as out of stock. Null, zero and negative stock also prevent purchases. Deleted rows are excluded. **View shop** refreshes prices and availability. Order checks quantity and price again before saving. It does not reserve or decrement inventory. Each integer product ID maps to a stable checkout UUID. Previously placed orders keep their original names and prices.

Upload still JPEG, PNG or WebP files up to 5 MB and 16 megapixels. FastAPI converts them to WebP and serves them publicly under `/api/product-images/`. Compose stores uploads in the `product-images` volume. Back up this volume with the catalog. Removing a photo detaches it from the product but leaves the file in storage.

The API checks the IAM `ADMIN` role for `GET /api/admin/categories`, `GET /api/admin/products`, `POST /api/admin/products` and `PUT /api/admin/products/{id}`. Send writes as multipart form data with a JSON `data` field and optional `photo` file. Include the latest `revision` when updating. A stale revision returns HTTP 409.

### Add a product through the API docs

1. Open [Swagger UI](http://localhost:8000/docs), expand `POST /api/auth/login` and choose **Try it out**. Submit the local admin username and password.
2. Copy the returned `accessToken`. Click **Authorize**, paste the token without a Bearer prefix and confirm.
3. Open `POST /api/admin/products`, choose **Try it out** and paste the JSON below into **data**. Optionally select a **photo**. Leave **Send empty value** unchecked for an omitted photo.
4. Choose **Execute**. A successful write returns HTTP 201 with the product UUID. Run `GET /api/products` or reload the shop to see the item.

```json
{"name":"Canvas tote","detail":"Cotton, 18 L","price":"12.50","quantity":5,"available":true}
```

| Service | Internal address | Responsibility |
| --- | --- | --- |
| IAM | host.docker.internal:9000 | Existing IAM website, REST login and RSA signing keys at `/oauth2/jwks` |
| Product | product:9093 | Reads the public catalog and handles internal catalog edits under `/internal/admin` |
| Customer | customer:9091 | Loads a MongoDB customer by IAM subject UUID and provisions an active profile on first use. Existing profiles with unrelated UUIDs remain separate. |
| Order | order:9092 | Looks up product prices, stores line snapshots and the total in one transaction, and accepts an idempotent paid receipt |
| Payment | api:8000 | Verifies IAM JWTs and ownership, coordinates checkout, stores each attempt and delivers confirmed payments |
| Website | web:80 | React storefront, catalog editor and Stripe components |

To use already running Spring applications, run the same updated jars locally. Set the same `CHECKOUT_SECRET` in Customer, Order, Product and FastAPI. Configure `PRODUCT_URL` for Order, `CUSTOMER_MONGODB_URI` for Customer and the PRODUCT_DATABASE_URL, PRODUCT_DATABASE_USER and PRODUCT_DATABASE_PASSWORD environment variables for Product. Set the normal Spring datasource, R2DBC and Liquibase connection properties to your databases. Order's original Liquibase scripts expect the PostgreSQL role `iteuser`. Set `IAM_URL`, `IAM_ISSUER`, `CUSTOMER_URL`, `PRODUCT_URL`, `ORDER_URL` and `DATABASE_URL` in the payment environment. The issuer must match IAM's `OAUTH2_ISSUER`. With Python 3.13 and Node 22 or later, run the following in separate terminals.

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
$item = $products | Where-Object { $_.quantity -gt 0 } | Select-Object -First 1
if (!$item) { throw "There are no in-stock products." }
$cart = @{items=@(@{id=$item.id;quantity=1})} | ConvertTo-Json -Depth 4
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

The API rejects browser-supplied owner, amount and currency fields. Payment status values on the wire are `pending`, `paid`, `failed` and `expired`. Spring orders use uppercase states. An order link can resume an existing payment using `active_payment_id` while Order is pending. Once Order confirms, `payment_id` identifies the settled payment. Missing credentials return 401, another customer's payment returns 404, a second active or paid attempt returns 409, an unavailable QR returns 410 and invalid input returns 422. The optional `POST /api/payments/{id}/stripe/expire` checks the provider before releasing a pending session.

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

The December 29, 2026 local run passed the Product tests, 25 FastAPI tests and 11 browser tests. Chrome completed Stripe sandbox payments with a successful card and a 3D Secure challenge. The declined card stayed unpaid and could be cancelled. Signed events reached FastAPI, the successful orders showed `PAID` in Spring, and a second payment request returned HTTP 409.

KHQR generation produced PNGs and matching MD5 identifiers using the configured test merchant. The automated bank confirmation and expiry tests used simulated responses. The Bakong SIT account check returned HTTP 503. Live bank acceptance remains unverified.

Run from the repository root with the stack running. The API tests use disposable PostgreSQL schemas, mocked provider responses and signed webhook payloads.

```powershell
docker compose --env-file .env.checkout run --rm --no-deps -v "${PWD}/microservices/payment-service/tests:/service/tests:ro" -v "${PWD}/microservices/payment-service/app:/service/app:ro" api python -m unittest discover -s tests
Set-Location microservices/payment-service/web
npm ci
npm run build
$env:CHROME_CHANNEL='chrome'
npx playwright test
```

To enable the real Stripe sandbox tests, set `$env:STRIPE_TEST='1'`, `$env:STORE_USERNAME='user'` and `$env:STORE_PASSWORD=Read-Host -MaskInput 'IAM password'` before running Playwright. Use test keys and a running Stripe CLI listener. The suite checks all four interfaces, success and decline in both Form and Elements, and a 3D Secure challenge in Elements. See [Stripe test cards](https://docs.stripe.com/testing). Use a future expiry and any three-digit CVC.

For real-bank acceptance, configure a production merchant account and token, select a low-value in-stock item, check the amount and payee in your bank app, and authorize the transfer yourself. Verify the matching transaction reference and the PAID receipt. A generated or decoded QR alone does not verify a transfer.
