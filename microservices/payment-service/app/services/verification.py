import asyncio
import logging
from datetime import datetime, timedelta, timezone
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy import literal, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.clients.bakong import BakongError, BatchItem, Transaction, bakong
from app.config import settings
from app.db import SessionLocal
from app.models import BakongCheck, Payment, PaymentStatus
from app.services.khqr import tlv

logger = logging.getLogger(__name__)


class TransactionMismatch(BakongError):
    pass


async def schedule_existing(db: AsyncSession):
    """Resume pre-upgrade pending QRs only if the encoded receiver matches."""
    receiver = settings.bakong_account_id
    if not receiver or len(receiver.encode()) > 32:
        return
    prefix = "000201010212" + tlv("29", tlv("00", receiver))
    pending = select(Payment.id, literal(receiver), Payment.created_at).where(
        Payment.method == "bakong", Payment.status == PaymentStatus.pending,
        Payment.khqr_md5.is_not(None), Payment.expires_at.is_not(None),
        Payment.qr_payload.startswith(prefix, autoescape=True),
    )
    await db.execute(insert(BakongCheck).from_select(
        ["payment_id", "receiver", "next_check"], pending
    ).on_conflict_do_nothing())


async def lookup(digests: list[str]) -> dict[str, BatchItem]:
    if len(digests) == 1:
        digest = digests[0]
        try:
            result = await bakong.check_md5(digest)
        except BakongError as exc:
            if exc.code not in (1, 3):
                raise
            return {digest: BatchItem(md5=digest, status="FAILED" if exc.code == 3 else "NOT_FOUND")}
        txn = Transaction.model_validate(result.data)
        return {digest: BatchItem(md5=digest, status="SUCCESS", data=txn)}

    result = await bakong.check_md5_list(digests)
    if not isinstance(result.data, list):
        raise BakongError("Expected a transaction list")
    items = [BatchItem.model_validate(item) for item in result.data]
    return {item.md5: item for item in items}


async def verify_due(db: AsyncSession, payment_id: UUID | None = None) -> list[Payment]:
    now = datetime.now(timezone.utc)
    interval = timedelta(seconds=settings.payment_check_interval_seconds)
    query = (
        select(Payment, BakongCheck).join(BakongCheck)
        .where(Payment.method == "bakong", Payment.status == PaymentStatus.pending,
               BakongCheck.next_check <= now)
        .order_by(BakongCheck.next_check)
        .limit(50).with_for_update(skip_locked=True)
    )
    if payment_id:
        query = query.where(Payment.id == payment_id)
    else:
        query = query.where((Payment.created_at <= now - interval) | (Payment.expires_at <= now))
    rows = (await db.execute(query)).all()
    if not rows:
        return []

    for payment, check in rows:
        # Cool down even after network errors. Always schedule a final expiry check.
        check.next_check = now + interval
        if now < payment.expires_at:
            check.next_check = min(check.next_check, payment.expires_at)
        else:
            # During a prolonged outage, old codes should not consume the entire daily budget.
            backoff = min(now - payment.expires_at, timedelta(hours=6))
            check.next_check = now + max(interval, backoff)
    try:
        results = await lookup([p.khqr_md5 for p, _ in rows])
    except (BakongError, ValidationError) as exc:
        await db.commit()
        if isinstance(exc, ValidationError):
            raise BakongError("Malformed transaction data") from exc
        raise

    error = None
    for payment, check in rows:
        item = results.get(payment.khqr_md5)
        if not item or (item.status == "SUCCESS" and not item.data):
            error = BakongError("Missing transaction details")
        elif item.status == "SUCCESS":
            txn = item.data
            if (txn.toAccountId != check.receiver or txn.currency.upper() != payment.currency
                    or txn.amount != payment.amount):
                error = TransactionMismatch("Transaction does not match this payment")
                continue
            payment.status = PaymentStatus.paid
            payment.transaction_reference = txn.hash
        elif item.status in {"FAILED", "STATIC_QR"}:
            payment.status = PaymentStatus.failed
        elif payment.expires_at <= now:
            payment.status = PaymentStatus.expired
    await db.commit()
    if error:
        raise error
    return [p for p, _ in rows]


async def run_checks():
    while True:
        await asyncio.sleep(15)
        try:
            async with SessionLocal() as db:
                await verify_due(db)
        except BakongError as exc:
            logger.warning("Bakong verification deferred (%s)", type(exc).__name__)
        except Exception:
            logger.exception("Bakong polling failed")
