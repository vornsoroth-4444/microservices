from decimal import Decimal

import stripe

from app.config import settings


def minor_units(amount: Decimal) -> int:
    # Both USD and KHR use hundredths in Stripe's API.
    return int(amount * 100)


class StripeClient:
    def __init__(self):
        self.http = stripe.HTTPXClient(timeout=20)
        self.client = stripe.StripeClient(
            settings.stripe_secret_key, stripe_version=settings.stripe_api_version,
            max_network_retries=1, http_client=self.http,
        )

    async def recent_checkout_events(self, event_types: list[str], since: int):
        try:
            page = await self.client.v1.events.list_async({
                "types": event_types, "created": {"gte": since}, "limit": 100,
            })
            return page.data
        finally:
            await self.http.close_async()

    async def expire_checkout(self, session_id: str):
        sessions = self.client.v1.checkout.sessions
        try:
            try:
                return await sessions.expire_async(session_id)
            except stripe.InvalidRequestError:
                # A webhook or a competing tab may have completed the session.
                return await sessions.retrieve_async(session_id)
        finally:
            await self.http.close_async()

    async def create_checkout(self, *, payment_id: str, amount_minor: int, currency: str, mode: str):
        return_url = f"{settings.frontend_url.rstrip('/')}/?payment_id={payment_id}"
        params = {
            "mode": "payment",
            "ui_mode": mode,
            "line_items": [{
                "price_data": {
                    "currency": currency.lower(), "unit_amount": amount_minor,
                    "product_data": {"name": "Order payment"},
                },
                "quantity": 1,
            }],
            "metadata": {"payment_id": payment_id},
        }
        if mode == "hosted_page":
            params.update(success_url=return_url, cancel_url=f"{return_url}&cancelled=1")
        elif mode in {"embedded_page", "form", "elements"}:
            params["return_url"] = return_url
            if mode == "embedded_page":
                params["redirect_on_completion"] = "if_required"
        else:
            raise ValueError("Unsupported Checkout mode")
        try:
            return await self.client.v1.checkout.sessions.create_async(
                params, options={"idempotency_key": payment_id},
            )
        finally:
            await self.http.close_async()
