from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field


class Category(BaseModel):
    id: int
    name: str


class AdminProduct(BaseModel):
    id: UUID
    sku: str
    name: str | None
    detail: str | None
    price: Decimal | None
    quantity: int | None
    available: bool
    categoryId: int | None
    imageUrl: str | None
    revision: str


class ProductChanges(BaseModel):
    model_config = {"extra": "forbid", "str_strip_whitespace": True}

    name: str = Field(min_length=1, max_length=255)
    detail: str = Field(default="", max_length=255)
    price: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    quantity: int = Field(strict=True, ge=0, le=2147483647)
    available: bool = Field(strict=True)
    categoryId: int | None = Field(default=None, strict=True, ge=1, le=2147483647)
    removeImage: bool = False
    revision: str | None = Field(default=None, pattern=r"^[0-9]{1,10}$")
