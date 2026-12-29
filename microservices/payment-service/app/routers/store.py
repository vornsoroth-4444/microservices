from uuid import UUID

from fastapi import APIRouter

from app.clients import platform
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
    return await platform.profile(user)


@router.post("/orders", status_code=201)
async def create_order(body: Cart, user: User) -> Order:
    customer = await platform.profile(user)
    return await platform.place(customer.id, body)


@router.get("/orders/{order_id}")
async def get_order(order_id: UUID, user: User) -> Order:
    return await platform.order(user.id, order_id)
