import enum
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from sqlalchemy import DateTime, Enum, ForeignKey, Index, Integer, Numeric, String, Text, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    failed = "failed"
    expired = "expired"


class Payment(Base):
    __tablename__ = "checkout_payments"
    __table_args__ = (
        Index("one_open_or_paid_per_order", "order_id", unique=True,
              postgresql_where=text("status IN ('pending','paid')")),
        Index("unique_settlement", "method", "transaction_reference", unique=True,
              postgresql_where=text("status = 'paid'")),
    )
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID] = mapped_column(index=True)
    customer_id: Mapped[uuid.UUID] = mapped_column(index=True)
    synced: Mapped[bool] = mapped_column(default=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3))
    method: Mapped[str] = mapped_column(String(20))
    status: Mapped[PaymentStatus] = mapped_column(Enum(PaymentStatus), default=PaymentStatus.pending, index=True)
    transaction_reference: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    khqr_md5: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    qr_payload: Mapped[str | None] = mapped_column(Text, nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class BakongQuota(Base):
    __tablename__ = "bakong_daily_usage"
    day: Mapped[date] = mapped_column(primary_key=True)
    requests: Mapped[int] = mapped_column(Integer)


class BakongCheck(Base):
    __tablename__ = "checkout_bakong_checks"
    payment_id: Mapped[uuid.UUID] = mapped_column(ForeignKey(Payment.id), primary_key=True)
    receiver: Mapped[str] = mapped_column(String(32))
    next_check: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
