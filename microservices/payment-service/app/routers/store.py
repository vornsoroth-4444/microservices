from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.clients import platform
from app.db import get_db
from app.models import Payment, PaymentStatus
from app.schemas.store import Cart, Login, Order, Product, Profile, Token
from app.services.auth import User

router = APIRouter(prefix="/api", tags=["store"])


@router.post("/auth/login")
async def login(body: Login) -> Token:
    return await platform.login(body)


@router.get("/products")
async def products() -> list[Product]:
    return await platform.products()


@router.get("/customers/me")
async def customer(user: User) -> Profile:
    profile = await platform.profile(user)
    profile.isAdmin = "ADMIN" in user.roles
    return profile


@router.post("/orders", status_code=201)
async def create_order(body: Cart, user: User) -> Order:
    customer = await platform.profile(user)
    return await platform.place(customer.id, body)


@router.get("/orders/{order_id}")
async def get_order(order_id: UUID, user: User, db: AsyncSession = Depends(get_db)) -> Order:
    order = await platform.order(user.id, order_id)
    # A refresh can happen between provider creation and saving the payment
    # URL, or after payment while delivery of the receipt is still pending.
    if order.status == "PENDING":
        order.active_payment_id = await db.scalar(select(Payment.id).where(
            Payment.order_id == order.id, Payment.customer_id == user.id,
            Payment.status.in_([PaymentStatus.pending, PaymentStatus.paid]),
        ))
    return order
