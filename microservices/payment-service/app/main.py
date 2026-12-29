import asyncio
from contextlib import asynccontextmanager

import httpx
from fastapi.responses import JSONResponse
from app.clients.bakong import BakongError, QuotaExceeded
from app.services.stripe_events import run_test_recovery
from app.services.verification import run_checks, schedule_existing, TransactionMismatch
from app.schemas.payments import Health
from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.db import SessionLocal, engine
from app.models import Base
from app.routers.catalog import router as catalog_router
from app.routers.store import router as store_router
from app.services.settlement import run_settlements
from app.routers.payments import router as payment_router
from app.routers.stripe_webhook import router as webhook_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with SessionLocal.begin() as db:
        await schedule_existing(db)
    tasks = [asyncio.create_task(run_checks()), asyncio.create_task(run_settlements())]
    if settings.stripe_secret_key.startswith("sk_test_"):
        tasks.append(asyncio.create_task(run_test_recovery()))
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        await engine.dispose()


app = FastAPI(title="Payment Service", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[settings.frontend_url], allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "OPTIONS"], allow_headers=["*"])
app.include_router(store_router)
app.include_router(catalog_router)
app.include_router(payment_router)
app.include_router(webhook_router)


@app.exception_handler(BakongError)
async def bakong_error(request, exc):
    if isinstance(exc, QuotaExceeded):
        return JSONResponse({"detail": "Bakong request limit reached"}, status_code=429)
    if isinstance(exc, TransactionMismatch):
        return JSONResponse({"detail": "Bakong transaction mismatch"}, status_code=409)
    return JSONResponse({"detail": "Bakong verification unavailable"}, status_code=502)


@app.get("/health", response_model=Health)
async def health():
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError, TimeoutError) as exc:
        raise HTTPException(503, "Database unavailable") from exc
    return Health()


@app.get("/ready", response_model=Health)
async def ready():
    """Wait for the checkout dependencies without using provider API quota."""
    await health()
    urls = [
        settings.iam_url.rstrip("/") + "/oauth2/jwks",
        *(base.rstrip("/") + "/actuator/health" for base in
          (settings.product_url, settings.customer_url, settings.order_url)),
    ]
    async with httpx.AsyncClient(timeout=3, trust_env=False) as client:
        results = await asyncio.gather(*(client.get(url) for url in urls), return_exceptions=True)
    if any(isinstance(result, Exception) or result.status_code != 200 for result in results):
        raise HTTPException(503, "Waiting for checkout services")
    return Health()
