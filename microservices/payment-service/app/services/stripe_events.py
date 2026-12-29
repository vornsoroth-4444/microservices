import asyncio
import logging
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.clients.stripe_client import StripeClient, minor_units
from app.config import settings
from app.db import SessionLocal
from app.models import Payment, PaymentStatus
from app.schemas.payments import StripeSession

logger = logging.getLogger(__name__)

EVENTS = {
    "checkout.session.completed": PaymentStatus.paid,
    "checkout.session.async_payment_succeeded": PaymentStatus.paid,
    "checkout.session.async_payment_failed": PaymentStatus.failed,
    "checkout.session.expired": PaymentStatus.expired,
}


class StripeMismatch(ValueError):
    pass


async def apply_checkout(db: AsyncSession, status: PaymentStatus, session: StripeSession) -> bool:
    """Apply a signed webhook or an event fetched directly from Stripe."""
    try:
        payment_id = UUID((session.metadata or {}).get("payment_id", ""))
    except ValueError:
        return False
    if status == PaymentStatus.paid and session.payment_status != "paid":
        return False

    payment = await db.scalar(select(Payment).where(
        Payment.id == payment_id, Payment.method == "stripe",
        Payment.transaction_reference == session.id, Payment.status == PaymentStatus.pending,
    ).with_for_update())
    if not payment:
        return False
    if status == PaymentStatus.paid:
        if (session.currency or "").upper() != payment.currency or session.amount_total != minor_units(payment.amount):
            raise StripeMismatch("Stripe amount or currency mismatch")
        payment.transaction_reference = session.payment_intent or session.id
    payment.status = status
    return True


async def recover_test_events() -> int:
    """Catch up when the local CLI was stopped. Never poll a live Stripe account."""
    if not settings.stripe_secret_key.startswith("sk_test_"):
        return 0
    now = datetime.now(timezone.utc)
    async with SessionLocal() as db:
        rows = await db.execute(select(Payment.transaction_reference, Payment.created_at).where(
            Payment.method == "stripe", Payment.status == PaymentStatus.pending,
            Payment.created_at < now - timedelta(seconds=15),
            Payment.created_at >= now - timedelta(days=30),
        ))
        pending = {ref: created for ref, created in rows if ref and ref.startswith("cs_test_")}
    if not pending:
        return 0

    since = int(min(pending.values()).timestamp()) - 60
    events = await StripeClient().recent_checkout_events(list(EVENTS), since)
    count = 0
    for event in events:
        if event.livemode is not False or event.type not in EVENTS:
            continue
        obj = event.data.object
        if obj.id not in pending:
            continue
        try:
            session = StripeSession.model_validate(obj.to_dict())
            async with SessionLocal.begin() as db:
                if await apply_checkout(db, EVENTS[event.type], session):
                    count += 1
        except ValueError:
            logger.warning("Rejected a mismatched Stripe test event")
    return count


async def run_test_recovery():
    while True:
        try:
            count = await recover_test_events()
            if count:
                logger.info("Recovered %d Stripe test events", count)
        except Exception as exc:
            logger.warning("Stripe test event recovery deferred (%s)", type(exc).__name__)
        await asyncio.sleep(30)
