import stripe
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.services.stripe_events import EVENTS, StripeMismatch, apply_checkout
from app.schemas.payments import StripeSession, WebhookAccepted

router = APIRouter(tags=["stripe"])


@router.post("/api/payments/webhooks/stripe", response_model=WebhookAccepted)
async def stripe_webhook(request: Request, stripe_signature: str | None = Header(default=None),
                         db: AsyncSession = Depends(get_db)):
    if not settings.stripe_webhook_secret:
        raise HTTPException(503, "Stripe webhook is not configured")
    try:
        event = stripe.Webhook.construct_event(
            await request.body(), stripe_signature or "", settings.stripe_webhook_secret,
        )
        status = EVENTS.get(event.type)
        if not status:
            return WebhookAccepted()
        session = StripeSession.model_validate(event.data.object.to_dict())
    except (ValueError, AttributeError, KeyError, TypeError, stripe.SignatureVerificationError) as exc:
        raise HTTPException(400, "Invalid Stripe signature or event") from exc

    try:
        if await apply_checkout(db, status, session):
            await db.commit()
    except StripeMismatch as exc:
        raise HTTPException(409, str(exc)) from exc
    return WebhookAccepted()
