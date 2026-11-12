"""Request/response models (the API contract)."""

from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PaymentStatus(str, Enum):
    success = "success"
    pending = "pending"
    failed = "failed"
    refunded = "refunded"


class Transaction(BaseModel):
    id: str
    merchant: str
    category: str
    amount: Decimal
    currency: str
    status: PaymentStatus
    payment_method: str
    card_issuer: str | None
    card_last4: str | None
    reference: str | None
    description: str | None
    failure_reason: str | None
    occurred_at: datetime
    coins_earned: int


class TransactionPage(BaseModel):
    items: list[Transaction]
    total: int
    page: int
    page_size: int
    total_pages: int


class Facets(BaseModel):
    categories: list[str]
    statuses: list[PaymentStatus]
    amount_min: Decimal
    amount_max: Decimal
    date_min: date
    date_max: date
    total: int


class CategorySpend(BaseModel):
    category: str
    total: Decimal
    count: int


class MonthlySpend(BaseModel):
    month: str = Field(description="YYYY-MM, bucketed in IST")
    total: Decimal
    count: int


class Reward(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str
    kind: Literal["voucher", "cashback", "perk"]
    cost_coins: int
    value_inr: Decimal


class Wallet(BaseModel):
    balance: int
    lifetime_earned: int
    lifetime_redeemed: int


class RedeemRequest(BaseModel):
    reward_id: str = Field(min_length=1, max_length=64)


class Redemption(BaseModel):
    id: UUID
    reward_id: str
    reward_name: str
    cost_coins: int
    code: str
    created_at: datetime


class RedeemResponse(BaseModel):
    redemption: Redemption
    balance: int
