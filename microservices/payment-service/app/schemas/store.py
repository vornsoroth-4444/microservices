from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, SecretStr, model_validator


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=255)
    password: SecretStr = Field(min_length=1, max_length=512)


class Token(BaseModel):
    accessToken: str
    expiresIn: int


class Identity(BaseModel):
    id: UUID
    username: str = Field(min_length=1)
    name: str
    email: str
    roles: list[str] = Field(default_factory=list, exclude=True)


class Profile(BaseModel):
    isAdmin: bool = False
    id: UUID
    username: str
    givenName: str | None
    familyName: str | None
    email: str


class Product(BaseModel):
    id: UUID
    name: str
    sku: str
    price: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    category: str
    quantity: int = Field(ge=0)
    imageUrl: str | None = None
    detail: str


class CartItem(BaseModel):
    model_config = {"extra": "forbid"}
    id: UUID
    quantity: int = Field(strict=True, ge=1, le=99)


class Cart(BaseModel):
    model_config = {"extra": "forbid"}
    items: list[CartItem] = Field(min_length=1, max_length=50)

    @model_validator(mode="after")
    def unique_products(self):
        if len({item.id for item in self.items}) != len(self.items):
            raise ValueError("Combine quantities of the same product")
        return self


class OrderLine(CartItem):
    name: str
    sku: str
    price: Decimal


class Order(BaseModel):
    id: UUID
    customer_id: UUID
    total_amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    currency: Literal["USD", "KHR"]
    status: Literal["PENDING", "PAID", "CANCELLED"]
    payment_id: UUID | None = None
    active_payment_id: UUID | None = None
    items: list[OrderLine] = Field(min_length=1)


class Receipt(BaseModel):
    payment_id: UUID
    amount: Decimal
    currency: str
