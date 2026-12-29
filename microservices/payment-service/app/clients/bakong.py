import asyncio
from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Annotated, Literal

import httpx
from pydantic import BaseModel, Field, RootModel, ValidationError
from sqlalchemy.dialects.postgresql import insert

from app.config import settings
from app.db import SessionLocal
from app.models import BakongQuota


class BakongError(RuntimeError):
    def __init__(self, message: str, code: int | None = None):
        super().__init__(message)
        self.code = code


class QuotaExceeded(BakongError):
    pass


class BakongResponse(BaseModel):
    responseCode: int
    errorCode: int | None = None
    responseMessage: str | None = None
    data: dict | list[dict] | None = None


class Transaction(BaseModel):
    toAccountId: str
    amount: Decimal = Field(gt=0, allow_inf_nan=False)
    currency: str
    hash: str = Field(min_length=1, max_length=255, pattern=r"^\S+$")


class BatchItem(BaseModel):
    md5: str
    status: Literal["SUCCESS", "FAILED", "NOT_FOUND", "STATIC_QR"]
    data: Transaction | None = None


class Renewal(BaseModel):
    email: str = Field(min_length=1, max_length=30)


class SourceInfo(BaseModel):
    appIconUrl: str
    appName: str
    appDeepLinkCallback: str


class Deeplink(BaseModel):
    qr: str = Field(min_length=1)
    sourceInfo: SourceInfo | None = None


Lookup = Annotated[str, Field(min_length=1, max_length=255)]
Reference = Annotated[str, Field(min_length=1, max_length=35)]
LookupList = RootModel[Annotated[list[Lookup], Field(min_length=1, max_length=50)]]


class ByMD5(BaseModel):
    md5: Lookup


class ByHash(BaseModel):
    hash: Lookup


class ByShortHash(BaseModel):
    hash: str = Field(min_length=8, max_length=8)
    amount: float = Field(gt=0, allow_inf_nan=False)
    currency: Literal["USD", "KHR"]


class ByAccount(BaseModel):
    accountId: Lookup


class ByInstruction(BaseModel):
    instructionRef: Reference


class ByExternal(BaseModel):
    externalRef: Reference


async def reserve_request():
    # Commit separately so a timeout or a failed payment cannot refund an API call.
    day = datetime.now(timezone(timedelta(hours=7))).date()
    stmt = insert(BakongQuota).values(day=day, requests=1).on_conflict_do_update(
        index_elements=[BakongQuota.day],
        set_={"requests": BakongQuota.requests + 1},
        where=BakongQuota.requests < 100,
    ).returning(BakongQuota.requests)
    async with SessionLocal.begin() as db:
        if await db.scalar(stmt) is None:
            raise QuotaExceeded("Daily Bakong request limit reached")


class BakongClient:
    def __init__(self, reserve: Callable[[], Awaitable[None]] = reserve_request,
                 transport: httpx.AsyncBaseTransport | None = None):
        self.base_url = settings.bakong_api_url.rstrip("/")
        self.token = settings.bakong_token
        self.reserve = reserve
        self.transport = transport
        self.renew_lock = asyncio.Lock()

    async def _post(self, operation: str, body: BaseModel, auth: bool = True) -> BakongResponse:
        async with httpx.AsyncClient(timeout=httpx.Timeout(15, connect=5), transport=self.transport) as client:
            for attempt in range(2):
                token = self.token
                headers = {"Authorization": f"Bearer {token}"} if auth and token else {}
                await self.reserve()
                try:
                    response = await client.post(
                        f"{self.base_url}/v1/{operation}",
                        json=body.model_dump(exclude_none=True), headers=headers,
                    )
                    if response.status_code == 401 and auth and attempt == 0:
                        async with self.renew_lock:
                            if self.token == token:
                                await self.renew_token()
                        continue
                    if response.status_code == 429:
                        raise QuotaExceeded("Bakong rate limit reached")
                    response.raise_for_status()
                    result = BakongResponse.model_validate_json(response.content)
                except (httpx.HTTPError, ValidationError) as exc:
                    raise BakongError("Invalid response from Bakong") from exc
                if result.responseCode != 0:
                    raise BakongError("Bakong request failed", result.errorCode)
                return result
        raise BakongError("Bakong authorization failed")

    async def renew_token(self):
        if not 1 <= len(settings.bakong_email) <= 30:
            raise BakongError("Check BAKONG_EMAIL")
        result = await self._post("renew_token", Renewal(email=settings.bakong_email), auth=False)
        token = result.data.get("token") if isinstance(result.data, dict) else None
        if not isinstance(token, str) or not token.strip():
            raise BakongError("Missing renewed token")
        self.token = token
        return result

    async def generate_deeplink(self, qr: str, source_info: dict | None = None):
        return await self._post("generate_deeplink_by_qr", Deeplink(qr=qr, sourceInfo=source_info), auth=False)

    async def check_md5(self, md5: str):
        return await self._post("check_transaction_by_md5", ByMD5(md5=md5))

    async def check_hash(self, hash: str):
        return await self._post("check_transaction_by_hash", ByHash(hash=hash))

    async def check_short_hash(self, hash: str, amount: float, currency: str):
        body = ByShortHash(hash=hash, amount=amount, currency=currency)
        return await self._post("check_transaction_by_short_hash", body)

    async def check_account(self, account_id: str):
        return await self._post("check_bakong_account", ByAccount(accountId=account_id))

    async def check_instruction_ref(self, instruction_ref: str):
        return await self._post("check_transaction_by_instruction_ref", ByInstruction(instructionRef=instruction_ref))

    async def check_external_ref(self, external_ref: str):
        return await self._post("check_transaction_by_external_ref", ByExternal(externalRef=external_ref))

    async def check_md5_list(self, md5: list[str]):
        return await self._post("check_transaction_by_md5_list", LookupList(md5))

    async def check_hash_list(self, hash: list[str]):
        return await self._post("check_transaction_by_hash_list", LookupList(hash))


bakong = BakongClient()
