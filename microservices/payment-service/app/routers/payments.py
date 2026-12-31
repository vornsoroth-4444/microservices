from datetime import datetime, timedelta, timezone
from uuid import UUID

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from app.clients import platform
from app.services.auth import User
from sqlalchemy.ext.asyncio import AsyncSession

from app.clients.stripe_client import StripeClient, minor_units
from app.config import settings
from app.db import get_db
from app.models import BakongCheck, Payment, PaymentStatus
from app.schemas.payments import PaymentCreate, PaymentOut, PaymentQrOut, PaymentStartOut
from app.services.khqr import build_khqr, qr_data_url, qr_png
from app.services.verification import verify_due

router = APIRouter(prefix="/api", tags=["payments"])


def start_khqr(payment: Payment, db: AsyncSession) -> PaymentStartOut:
    if not settings.bakong_account_id or not (settings.bakong_token or settings.bakong_email):
        raise HTTPException(503, "Bakong is not configured")
    now = datetime.now(timezone.utc)
    expires = (now + timedelta(minutes=10)).replace(microsecond=0)
    try:
        qr, digest = build_khqr(
            account_id=settings.bakong_account_id, amount=payment.amount, currency=payment.currency,
            bill_number=payment.id.hex[:25], expiry_unix=int(expires.timestamp()),
            merchant_name=settings.bakong_merchant_name, merchant_city=settings.bakong_merchant_city,
        )
    except ValueError as exc:
        raise HTTPException(503, "Invalid Bakong merchant configuration") from exc
    payment.khqr_md5, payment.qr_payload, payment.expires_at = digest, qr, expires
    db.add(BakongCheck(payment_id=payment.id, receiver=settings.bakong_account_id,
                       next_check=now))
    return PaymentStartOut(payment=payment, qr_payload=qr, qr_image=qr_data_url(qr),
                           check_interval_seconds=settings.payment_check_interval_seconds,
                           merchant_name=settings.bakong_merchant_name)


async def start_stripe(payment: Payment, mode: str) -> PaymentStartOut:
    if not (settings.stripe_secret_key.startswith("sk_") and settings.stripe_public_key.startswith("pk_")
            and settings.stripe_webhook_secret.startswith("whsec_")):
        raise HTTPException(503, "Stripe keys or webhook are not configured")
    try:
        session = await StripeClient().create_checkout(
            payment_id=str(payment.id), amount_minor=minor_units(payment.amount),
            currency=payment.currency, mode=mode,
        )
    except stripe.StripeError as exc:
        raise HTTPException(502, "Could not create Stripe Checkout Session") from exc
    payment.transaction_reference = session.id
    payment.expires_at = datetime.fromtimestamp(session.expires_at, timezone.utc)
    return PaymentStartOut(
        payment=payment, client_secret=session.client_secret, checkout_url=session.url,
        checkout_session_id=session.id, publishable_key=settings.stripe_public_key,
    )


@router.post("/payments", response_model=PaymentStartOut, status_code=201)
async def start_payment(body: PaymentCreate, user: User, db: AsyncSession = Depends(get_db)):
    order = await platform.order(user.id, body.order_id)
    if order.status != "PENDING":
        raise HTTPException(409, "Order is not awaiting payment")
    previous = await db.scalar(select(Payment).where(
        Payment.order_id == order.id, Payment.status.in_([PaymentStatus.paid, PaymentStatus.pending])
    ))
    if previous:
        raise HTTPException(409, "Order already has a paid or pending payment")
    payment = Payment(order_id=order.id, customer_id=user.id, amount=order.total_amount, currency=order.currency, method=body.method)
    db.add(payment)
    try:
        # Reserve the order before contacting either provider, even across workers.
        await db.flush()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409, "Order already has a payment") from exc
    try:
        result = start_khqr(payment, db) if body.method == "bakong" else await start_stripe(payment, body.ui_mode)
    except HTTPException:
        payment.status = PaymentStatus.failed
        await db.commit()
        raise
    await db.commit()
    return result


@router.get("/payments", response_model=list[PaymentOut])
async def recent_payments(user: User, db: AsyncSession = Depends(get_db)):
    query = select(Payment).where(Payment.customer_id == user.id).order_by(Payment.created_at.desc()).limit(20)
    return (await db.scalars(query)).all()


@router.get("/payments/{payment_id}", response_model=PaymentOut)
async def get_payment(payment_id: UUID, user: User, db: AsyncSession = Depends(get_db)):
    payment = await db.get(Payment, payment_id)
    if not payment or payment.customer_id != user.id:
        raise HTTPException(404, "Payment not found")
    return payment


@router.post("/payments/{payment_id}/stripe/expire", response_model=PaymentOut)
async def expire_stripe_checkout(payment_id: UUID, user: User, db: AsyncSession = Depends(get_db)):
    payment = await db.get(Payment, payment_id, with_for_update=True)
    if not payment or payment.customer_id != user.id or payment.method != "stripe":
        raise HTTPException(404, "Stripe payment not found")
    if payment.status != PaymentStatus.pending:
        return payment
    try:
        session = await StripeClient().expire_checkout(payment.transaction_reference)
    except stripe.StripeError as exc:
        raise HTTPException(502, "Could not close checkout. Please try again.") from exc
    if (session.id != payment.transaction_reference or session.status != "expired"
            or session.payment_status != "unpaid"):
        raise HTTPException(409, "Stripe may be processing your payment. Wait for confirmation before paying again.")
    payment.status = PaymentStatus.expired
    await db.commit()
    return payment


@router.get("/payments/{payment_id}/qr", response_model=PaymentQrOut,
            responses={200: {"content": {"image/png": {}}}})
async def get_payment_qr(payment_id: UUID, user: User, request: Request, db: AsyncSession = Depends(get_db)):
    payment = await get_payment(payment_id, user, db)
    if payment.method != "bakong" or not payment.qr_payload:
        raise HTTPException(404, "Bakong QR payment not found")
    if payment.status != PaymentStatus.pending or payment.expires_at <= datetime.now(timezone.utc):
        raise HTTPException(410, "This QR is no longer active")
    if "image/png" in request.headers.get("accept", ""):
        return Response(qr_png(payment.qr_payload), media_type="image/png", headers={"Cache-Control": "no-store"})
    return PaymentQrOut(payment_id=payment.id, status=payment.status, expires_at=payment.expires_at,
                        qr_payload=payment.qr_payload, qr_image=qr_data_url(payment.qr_payload),
                        merchant_name=settings.bakong_merchant_name)


@router.post("/payments/{payment_id}/check", response_model=PaymentOut)
async def check_bakong_payment(payment_id: UUID, user: User, db: AsyncSession = Depends(get_db)):
    payment = await get_payment(payment_id, user, db)
    if payment.method != "bakong":
        raise HTTPException(404, "Bakong payment not found")
    await verify_due(db, payment_id)
    return payment
