from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field, field_validator
from app.models import PaymentStatus


class PaymentCreate(BaseModel):
    model_config = {"extra": "forbid"}

    @field_validator("method", mode="before")
    @classmethod
    def normalize_method(cls, value):
        return value.lower() if isinstance(value, str) else value

    order_id: UUID
    method: Literal["bakong", "stripe"]
    ui_mode: Literal["hosted_page", "embedded_page", "form", "elements"] = "elements"


class PaymentOut(BaseModel):
    id: UUID
    order_id: UUID
    amount: Decimal
    currency: str
    method: str
    status: PaymentStatus
    transaction_reference: str | None
    expires_at: datetime | None

    model_config = {"from_attributes": True}


class PaymentStartOut(BaseModel):
    payment: PaymentOut
    client_secret: str | None = None
    checkout_url: str | None = None
    checkout_session_id: str | None = None
    publishable_key: str | None = None
    qr_payload: str | None = None
    qr_image: str | None = None
    check_interval_seconds: int | None = None
    merchant_name: str | None = None


class PaymentQrOut(BaseModel):
    payment_id: UUID
    status: PaymentStatus
    expires_at: datetime | None
    qr_payload: str
    qr_image: str
    merchant_name: str | None = None


class Health(BaseModel):
    status: Literal["ok"] = "ok"


class StripeSession(BaseModel):
    id: str
    metadata: dict[str, str] | None = None
    payment_status: str | None = None
    amount_total: int | None = None
    currency: str | None = None
    payment_intent: str | None = None


class WebhookAccepted(BaseModel):
    received: bool = True
