import asyncio
import logging

from fastapi import HTTPException
from sqlalchemy import select

from app.clients import platform
from app.db import SessionLocal
from app.models import Payment, PaymentStatus
from app.schemas.store import Receipt

logger = logging.getLogger(__name__)


async def deliver(db):
    # A paid row is itself the durable work queue. Retrying the same receipt is safe.
    pending = select(Payment).where(Payment.status == PaymentStatus.paid, ~Payment.synced)
    ids = (await db.scalars(pending.with_only_columns(Payment.id))).all()
    for payment_id in ids:
        payment = await db.scalar(pending.where(Payment.id == payment_id).with_for_update(skip_locked=True))
        if payment:
            receipt = Receipt(payment_id=payment.id, amount=payment.amount, currency=payment.currency)
            try:
                order = await platform.order(payment.customer_id, payment.order_id, receipt)
                payment.synced = order.status == "PAID" and order.payment_id == payment.id
            except HTTPException as exc:
                logger.warning("Order %s update deferred (HTTP %s)", payment.order_id, exc.status_code)
        await db.commit()


async def run_settlements():
    while True:
        try:
            async with SessionLocal() as db:
                await deliver(db)
        except Exception:
            logger.exception("Order delivery failed")
        await asyncio.sleep(3)
