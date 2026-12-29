import asyncio
import hashlib
import hmac
import json
import time
import unittest
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import httpx
import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.security import HTTPAuthorizationCredentials
from app.services.auth import keys
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.schema import CreateSchema, DropSchema

from app.clients.bakong import BakongClient, BakongError, BakongQuota, QuotaExceeded, bakong, reserve_request
from app.clients.stripe_client import StripeClient
from app.config import settings
from app.db import get_db
from app.main import app
from app.services.auth import current_user
from app.schemas.store import Identity, Order
from app.services.verification import verify_due
from app.services.settlement import deliver
from app.clients import platform
from fastapi import HTTPException
from app.services.verification import schedule_existing
from app.services.stripe_events import recover_test_events
from app.models import Base, Payment, BakongCheck
from app.services.khqr import build_khqr, crc16_ccitt_false, md5_hex, tlv


class AuthenticationTests(unittest.TestCase):
    def test_iam_rest_claims(self):
        private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        now = int(time.time())
        claims = dict(iss=settings.iam_issuer, iat=now, exp=now + 60, sub=str(uuid4()),
                      preferred_username="user", jti=str(uuid4()))

        def verify(**updates):
            token = jwt.encode(claims | updates, private_key, algorithm="RS256")
            return current_user(HTTPAuthorizationCredentials(scheme="Bearer", credentials=token))

        with patch.object(keys, "get_signing_key_from_jwt", return_value=SimpleNamespace(key=private_key.public_key())):
            self.assertEqual(str(verify().id), claims["sub"])
            for invalid in [dict(iss="wrong"), dict(exp=now - 1), dict(sub="anonymous"), dict(aud="another-app")]:
                with self.assertRaises(HTTPException) as exc:
                    verify(**invalid)
                self.assertEqual(exc.exception.status_code, 401)


class QRTests(unittest.TestCase):
    def test_vectors(self):
        self.assertEqual(crc16_ccitt_false(b"123456789"), "29B1")
        self.assertEqual(tlv("01", "ABC"), "0103ABC")
        for length in (0, 1, 55, 56, 64, 120, 500):
            data = b"x" * length
            self.assertEqual(md5_hex(data), hashlib.md5(data, usedforsecurity=False).hexdigest())

    def test_dynamic(self):
        expires = int(time.time()) + 600
        qr, digest = build_khqr(account_id="demo@bank", amount=Decimal("500.00"), currency="KHR",
                                bill_number="ABC", expiry_unix=expires, merchant_name="Shop", merchant_city="City")
        self.assertTrue(qr.startswith("00020101021229130009demo@bank"))
        self.assertIn("53031165403500", qr)
        self.assertIn("62070103ABC99340013", qr)
        self.assertTrue(qr.endswith(f"0113{expires}0006304" + crc16_ccitt_false(qr[:-4].encode())))
        self.assertEqual(digest, hashlib.md5(qr.encode(), usedforsecurity=False).hexdigest())


class ClientTests(unittest.IsolatedAsyncioTestCase):
    async def test_renew_and_retry_only_once(self):
        requests = []

        def respond(request):
            requests.append(request)
            if request.url.path.endswith("renew_token"):
                self.assertNotIn("Authorization", request.headers)
                return httpx.Response(200, json={"responseCode": 0, "data": {"token": "fresh"}})
            return httpx.Response(401)

        client = BakongClient(AsyncMock(), httpx.MockTransport(respond))
        with patch.object(settings, "bakong_email", "test@example.org"), self.assertRaises(BakongError):
            await client.check_md5("abc")
        self.assertEqual(len(requests), 3)
        self.assertEqual(requests[-1].headers["Authorization"], "Bearer fresh")
        self.assertEqual(client.reserve.await_count, 3)

    async def test_all_operations(self):
        calls = []

        def respond(request):
            calls.append((request.method, request.url.path, json.loads(request.content)))
            return httpx.Response(200, json={"responseCode": 0, "data": {"token": "new"}})

        client = BakongClient(AsyncMock(), httpx.MockTransport(respond))
        with patch.object(settings, "bakong_email", "test@example.org"):
            await client.renew_token()
        await client.generate_deeplink("qr")
        await client.check_account("a@bank")
        await client.check_md5("id")
        await client.check_hash("hash")
        await client.check_short_hash("12345678", 1, "USD")
        await client.check_instruction_ref("instruction")
        await client.check_external_ref("external")
        await client.check_md5_list(["id"])
        await client.check_hash_list(["hash"])
        self.assertEqual(len({path for method, path, body in calls if method == "POST"}), 10)
        self.assertEqual(calls[-2][2], ["id"])
        self.assertEqual(calls[-1][2], ["hash"])
        with self.assertRaises(ValueError):
            await client.check_md5_list(["id"] * 51)
        with self.assertRaises(ValueError):
            await client.check_hash_list([])


class ServiceTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.schema = "test_" + uuid4().hex
        self.engine = create_async_engine(settings.database_url, connect_args={
            "server_settings": {"search_path": self.schema}
        })
        self.addAsyncCleanup(self.engine.dispose)
        async with self.engine.begin() as conn:
            await conn.execute(CreateSchema(self.schema))
            await conn.run_sync(Base.metadata.create_all)
        self.addAsyncCleanup(self.drop_schema)
        self.sessions = async_sessionmaker(self.engine, expire_on_commit=False)

        async def dependency():
            async with self.sessions() as db:
                yield db

        self.user = Identity(id=uuid4(), username="test", email="test@example.org", name="Test")
        self.orders = {}

        async def lookup(owner, order_id, receipt=None):
            order = self.orders.get(order_id)
            if not order or order.customer_id != owner:
                raise HTTPException(404)
            if receipt:
                self.assertEqual(receipt.amount, order.total_amount)
                order.status = "PAID"
                order.payment_id = receipt.payment_id
            return order

        self.enterContext(patch.object(platform, "order", side_effect=lookup))
        self.enterContext(patch.dict(app.dependency_overrides, {get_db: dependency, current_user: lambda: self.user}))
        self.enterContext(patch("app.clients.bakong.SessionLocal", self.sessions))
        self.enterContext(patch.multiple(settings, bakong_account_id="shop@bank", bakong_token="mock",
                                        bakong_merchant_city="City", bakong_merchant_name="Shop",
                                        stripe_webhook_secret="whsec_example", stripe_public_key="pk_test_example",
                                        stripe_secret_key="sk_test_example"))
        self.response = {"responseCode": 1, "errorCode": 1}
        self.requests = []

        def respond(request):
            self.requests.append(request)
            return httpx.Response(200, json=self.response)

        self.enterContext(patch.object(bakong, "transport", httpx.MockTransport(respond)))
        self.api = await self.enterAsyncContext(httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test/api/"
        ))

    async def drop_schema(self):
        async with self.engine.begin() as conn:
            await conn.execute(DropSchema(self.schema, cascade=True))

    async def start(self, method="BAKONG", mode="elements", currency="USD", amount="12.50"):
        oid = uuid4()
        self.orders[oid] = Order(id=oid, customer_id=self.user.id, total_amount=amount, currency=currency,
                                 items=[dict(id=uuid4(), sku="tote", name="Tote", price=amount, quantity=1)],
                                 status="PENDING")
        body = {"order_id": str(oid), "method": method, "ui_mode": mode}
        result = await self.api.post("payments", json=body)
        self.assertEqual(result.status_code, 201, result.text)
        self.assertNotIn(settings.stripe_secret_key, result.text)
        self.assertNotIn(settings.stripe_webhook_secret, result.text)
        self.assertEqual((await self.api.post("payments", json=body)).status_code, 409)
        return result.json()["payment"]["id"]

    async def due(self, expire=False):
        past = datetime.now(timezone.utc) - timedelta(seconds=1)
        async with self.sessions.begin() as db:
            await db.execute(update(BakongCheck).values(next_check=past))
            if expire:
                await db.execute(update(Payment).values(expires_at=past))

    async def test_validation(self):
        result = await self.api.post("orders", json={"customer_id": "a", "amount": "5.3", "currency": "KHR"})
        self.assertEqual(result.status_code, 422)
        self.assertEqual((await self.api.get(f"payments/{uuid4()}")).status_code, 404)

    async def test_verify_single_and_cooldown(self):
        pid = await self.start()
        qr = await self.api.get(f"payments/{pid}/qr", headers={"Accept": "image/png"})
        self.assertTrue(qr.content.startswith(b"\x89PNG"))
        path = f"payments/{pid}/check"
        await self.due()
        for _ in range(2):
            self.assertEqual((await self.api.post(path)).json()["status"], "pending")
        self.assertEqual(len(self.requests), 1)
        txn = {"hash": "tx", "amount": 12.5, "currency": "USD", "toAccountId": "shop@bank"}
        for wrong in [{"currency": "KHR"}, {"amount": 1}, {"toAccountId": "other@bank"}]:
            await self.due()
            self.response = {"responseCode": 0, "data": txn | wrong}
            self.assertEqual((await self.api.post(path)).status_code, 409)
        await self.due()
        self.response = {"responseCode": 0, "data": txn}
        self.assertEqual((await self.api.post(path)).json()["status"], "paid")
        self.assertEqual((await self.api.get(f"payments/{pid}")).json()["transaction_reference"], "tx")

    async def test_batch_expiry_and_renew(self):
        for _ in range(2):
            await self.start()
        await self.due(expire=True)
        async with self.sessions() as db:
            one, two = (await db.scalars(select(Payment))).all()
        self.response = {"responseCode": 0, "data": [
            {"md5": two.khqr_md5, "status": "NOT_FOUND"},
            {"md5": one.khqr_md5, "status": "SUCCESS", "data": {
                "hash": "abc", "currency": "USD", "amount": 12.5, "toAccountId": "shop@bank"
            }},
        ]}
        async with self.sessions() as db:
            rows = await verify_due(db)
        self.assertEqual({p.id: p.status for p in rows}, {one.id: "paid", two.id: "expired"})
        self.assertEqual(len(self.requests), 1)
        self.assertTrue(self.requests[0].url.path.endswith("md5_list"))
        retry = await self.api.post("payments", json={"order_id": str(two.order_id), "method": "bakong"})
        self.assertEqual(retry.status_code, 201)
        self.assertNotEqual(retry.json()["qr_payload"], two.qr_payload)

    async def test_outage_does_not_prove_expiry(self):
        pid = await self.start()
        await self.due(expire=True)
        with patch.object(bakong, "check_md5", side_effect=BakongError("outage")):
            response = await self.api.post(f"payments/{pid}/check")
        self.assertEqual(response.status_code, 502)
        self.assertEqual((await self.api.get(f"payments/{pid}")).json()["status"], "pending")
        self.assertEqual((await self.api.get(f"payments/{pid}/qr")).status_code, 410)

    async def test_bakong_failure_is_terminal(self):
        pid = await self.start()
        self.response = {"responseCode": 1, "errorCode": 3}
        for _ in range(2):
            self.assertEqual((await self.api.post(f"payments/{pid}/check")).json()["status"], "failed")
        self.assertEqual(len(self.requests), 1)

    async def test_resume_legacy_qr(self):
        await self.start()
        async with self.sessions.begin() as db:
            await db.execute(delete(BakongCheck))
            with patch.object(settings, "bakong_account_id", "different@bank"):
                await schedule_existing(db)
            self.assertIsNone(await db.scalar(select(BakongCheck)))
            await schedule_existing(db)
            await schedule_existing(db)
            self.assertEqual((await db.scalars(select(BakongCheck))).one().receiver, "shop@bank")

    async def test_quota_atomic(self):
        await reserve_request()
        async with self.sessions.begin() as db:
            await db.execute(update(BakongQuota).values(requests=99))
        results = await asyncio.gather(reserve_request(), reserve_request(), return_exceptions=True)
        self.assertEqual(sum(isinstance(r, QuotaExceeded) for r in results), 1)

    async def notify(self, pid, event="completed", valid=True, **changes):
        session = {"id": "cs_one", "object": "checkout.session", "metadata": {"payment_id": pid},
                   "payment_status": "paid", "amount_total": 1250, "currency": "usd", "payment_intent": "pi_one"}
        payload = json.dumps({"id": "evt_example", "object": "event", "type": "checkout.session." + event,
                              "data": {"object": session | changes}})
        stamp = int(time.time())
        signature = hmac.new(settings.stripe_webhook_secret.encode(), f"{stamp}.{payload}".encode(), "sha256")
        header = f"t={stamp},v1={signature.hexdigest()}" if valid else "bad"
        return await self.api.post("payments/webhooks/stripe", content=payload, headers={"Stripe-Signature": header})

    async def test_stripe_missed_test_event(self):
        self.enterContext(patch("app.services.stripe_events.SessionLocal", self.sessions))
        session = SimpleNamespace(id="cs_test_one", expires_at=time.time() + 3600, client_secret="demo", url=None)
        with patch.object(StripeClient, "create_checkout", return_value=session):
            pid = await self.start("stripe", mode="hosted_page")
        async with self.sessions.begin() as db:
            await db.execute(update(Payment).values(created_at=datetime.now(timezone.utc) - timedelta(minutes=2)))

        def event(live=False, **changes):
            data = {"id": session.id, "metadata": {"payment_id": pid}, "payment_status": "paid",
                    "currency": "usd", "amount_total": 1250, "payment_intent": "pi_recovered"} | changes
            obj = SimpleNamespace(id=data["id"], to_dict=lambda: data)
            return SimpleNamespace(livemode=live, type="checkout.session.completed",
                                   data=SimpleNamespace(object=obj))

        with patch.object(StripeClient, "recent_checkout_events") as fetch:
            with patch.object(settings, "stripe_secret_key", "sk_live_example"):
                self.assertEqual(await recover_test_events(), 0)
                fetch.assert_not_awaited()
            fetch.return_value = [event(live=True), event(amount_total=1), event(currency="khr"),
                                  event(payment_status="unpaid"), event(id="cs_test_other"),
                                  event(metadata={"payment_id": str(uuid4())})]
            self.assertEqual(await recover_test_events(), 0)
            self.assertEqual((await self.api.get(f"payments/{pid}")).json()["status"], "pending")
            fetch.return_value = [event(), event()]
            self.assertEqual(await recover_test_events(), 1)
            self.assertEqual(await recover_test_events(), 0)
        result = (await self.api.get(f"payments/{pid}")).json()
        self.assertEqual((result["status"], result["transaction_reference"]), ("paid", "pi_recovered"))

    async def test_signed_webhook(self):
        session = SimpleNamespace(id="cs_one", expires_at=time.time() + 3600, client_secret="demo", url=None)
        with patch.object(StripeClient, "create_checkout", return_value=session):
            pid = await self.start("STRIPE")
        self.assertEqual((await self.notify(pid, valid=False)).status_code, 400)
        self.assertEqual((await self.notify(pid, amount_total=1)).status_code, 409)
        await self.notify(pid, payment_status="unpaid")
        await self.notify(pid, id="cs_wrong")
        self.assertEqual((await self.api.get(f"payments/{pid}")).json()["status"], "pending")
        for event in ("completed", "completed", "expired"):
            self.assertEqual((await self.notify(pid, event)).status_code, 200)
        result = (await self.api.get(f"payments/{pid}")).json()
        self.assertEqual((result["status"], result["transaction_reference"]), ("paid", "pi_one"))

    async def test_stripe_terminal_events_and_khr(self):
        session = SimpleNamespace(id="cs_one", expires_at=time.time() + 3600, client_secret="demo", url=None)
        for event, expected in [("expired", "expired"), ("async_payment_failed", "failed")]:
            with patch.object(StripeClient, "create_checkout", return_value=session) as create:
                pid = await self.start("stripe", currency="KHR", amount="5000")
                self.assertEqual(create.await_args.kwargs["amount_minor"], 500000)
            await self.notify(pid, event)
            self.assertEqual((await self.api.get(f"payments/{pid}")).json()["status"], expected)

    async def test_back_to_cart_closes_only_open_stripe_checkout(self):
        session = SimpleNamespace(id="cs_open", expires_at=time.time() + 3600, client_secret="demo", url=None)
        with patch.object(StripeClient, "create_checkout", return_value=session):
            pid = await self.start("stripe")
        path = f"payments/{pid}/stripe/expire"
        with patch.object(StripeClient, "expire_checkout") as expire:
            expire.return_value = SimpleNamespace(id=session.id, status="complete", payment_status="paid")
            self.assertEqual((await self.api.post(path)).status_code, 409)
            self.assertEqual((await self.api.get(f"payments/{pid}")).json()["status"], "pending")
            expire.return_value = SimpleNamespace(id=session.id, status="expired", payment_status="unpaid")
            for _ in range(2):
                self.assertEqual((await self.api.post(path)).json()["status"], "expired")
            self.assertEqual(expire.await_count, 2)
            qr = await self.start()
            self.assertEqual((await self.api.post(f"payments/{qr}/stripe/expire")).status_code, 404)

    async def test_back_to_cart_after_payment_returns_receipt(self):
        session = SimpleNamespace(id="cs_one", expires_at=time.time() + 3600, client_secret="demo", url=None)
        with patch.object(StripeClient, "create_checkout", return_value=session):
            pid = await self.start("stripe")
        await self.notify(pid)
        with patch.object(StripeClient, "expire_checkout") as expire:
            result = await self.api.post(f"payments/{pid}/stripe/expire")
            self.assertEqual(result.json()["status"], "paid")
            expire.assert_not_awaited()

    async def test_requires_jwt_and_owner(self):
        pid = await self.start()
        self.assertEqual((await self.api.get("payments")).json()[0]["id"], pid)
        self.user = self.user.model_copy(update={"id": uuid4()})
        self.assertEqual((await self.api.get(f"payments/{pid}")).status_code, 404)
        self.assertEqual((await self.api.get(f"payments/{pid}/qr")).status_code, 404)
        self.assertEqual((await self.api.post(f"payments/{pid}/check")).status_code, 404)
        self.assertEqual((await self.api.get("payments")).json(), [])
        del app.dependency_overrides[current_user]
        self.assertEqual((await self.api.get(f"payments/{pid}")).status_code, 401)

    async def test_order_link_recovers_only_the_customers_active_payment(self):
        pid = await self.start()
        order_id = next(iter(self.orders))
        url = f"orders/{order_id}"
        self.assertEqual((await self.api.get(url)).json()["active_payment_id"], pid)
        await self.due(expire=True)
        await self.api.post(f"payments/{pid}/check")
        self.assertIsNone((await self.api.get(url)).json()["active_payment_id"])
        self.user = self.user.model_copy(update={"id": uuid4()})
        self.assertEqual((await self.api.get(url)).status_code, 404)

    async def test_order_delivery_retries(self):
        pid = await self.start()
        self.response = {"responseCode": 0, "data": {
            "hash": "tx", "amount": 12.5, "currency": "USD", "toAccountId": "shop@bank"
        }}
        await self.api.post(f"payments/{pid}/check")
        order = next(iter(self.orders.values()))
        async with self.sessions() as db:
            with patch.object(platform, "order", side_effect=HTTPException(502)):
                await deliver(db)
            self.assertEqual(order.status, "PENDING")
            await deliver(db)
            await deliver(db)
        self.assertEqual(order.status, "PAID")
        self.assertEqual(str(order.payment_id), pid)
        self.assertEqual(platform.order.await_count, 3)

    async def test_concurrent_payment_reservation(self):
        oid = uuid4()
        self.orders[oid] = Order(id=oid, customer_id=self.user.id, total_amount="12.50", currency="USD",
                                 items=[dict(id=uuid4(), sku="tote", name="Tote", price="12.50", quantity=1)],
                                 status="PENDING")
        body = {"order_id": str(oid), "method": "BAKONG"}
        responses = await asyncio.gather(*(self.api.post("payments", json=body) for _ in range(3)))
        self.assertEqual(sorted(r.status_code for r in responses), [201, 409, 409])
