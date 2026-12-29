from uuid import UUID

import httpx
from fastapi import HTTPException
from pydantic import TypeAdapter, ValidationError

from app.config import settings
from app.schemas.store import Cart, Identity, Login, Order, Product, Profile, Receipt, Token


async def request(base, path, model, *, owner=None, body=None, method=None):
    headers = {}
    if owner:
        if not settings.checkout_secret:
            raise HTTPException(503, "Checkout service key is missing")
        headers = {"X-Checkout-Key": settings.checkout_secret, "X-Customer-Id": str(owner)}
    try:
        async with httpx.AsyncClient(base_url=base, timeout=12, trust_env=False) as client:
            response = await client.request(method or ("POST" if body is not None else "GET"), path, json=body, headers=headers)
            response.raise_for_status()
            return TypeAdapter(model).validate_json(response.content)
    except httpx.HTTPStatusError as exc:
        code = exc.response.status_code
        errors = {400: "Invalid request", 401: "Incorrect username or password",
                  403: "Checkout access denied", 404: "Product or order not found",
                  409: "This order cannot be paid", 429: "Too many requests"}
        if path == "/internal/checkout/orders":
            errors.update({400: "Check the order quantities and total",
                           409: "An item is out of stock or the quantity changed"})
        if path.startswith("/internal/admin/"):
            errors.update({400: "Check the product fields and category",
                           409: "This product changed. Reload the catalog before editing again."})
        raise HTTPException(code if code in errors else 502, errors.get(code, "Platform service error")) from exc
    except (httpx.HTTPError, ValidationError) as exc:
        raise HTTPException(502, "Platform service unavailable") from exc


async def login(data: Login) -> Token:
    return await request(settings.iam_url, "/api/auth/login", Token,
                         body={"username": data.username, "password": data.password.get_secret_value()})


async def profile(user: Identity) -> Profile:
    result = await request(settings.customer_url, "/internal/checkout/profile", Profile,
                           owner=user.id, body=user.model_dump(mode="json"))
    if result.id != user.id:
        raise HTTPException(403, "Customer mismatch")
    return result


async def products() -> list[Product]:
    return await request(settings.product_url, "/api/products", list[Product])


async def place(owner: UUID, cart: Cart) -> Order:
    return await request(settings.order_url, "/internal/checkout/orders", Order,
                         owner=owner, body=cart.model_dump(mode="json"))


async def order(owner: UUID, order_id: UUID, receipt: Receipt | None = None) -> Order:
    path = f"/internal/checkout/orders/{order_id}" + ("/paid" if receipt else "")
    result = await request(settings.order_url, path, Order, owner=owner,
                           body=receipt.model_dump(mode="json") if receipt else None)
    if result.id != order_id or result.customer_id != owner:
        raise HTTPException(404, "Order not found")
    return result
