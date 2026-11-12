"""Transaction filter parsing, shared by the list and analytics endpoints so the
table and the charts are always looking at the same slice of data."""

from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import Query

from app.errors import BadRequest
from app.schemas import PaymentStatus


@dataclass(frozen=True)
class TransactionFilters:
    categories: list[str] = field(default_factory=list)
    statuses: list[PaymentStatus] = field(default_factory=list)
    date_from: date | None = None
    date_to: date | None = None
    amount_min: Decimal | None = None
    amount_max: Decimal | None = None
    q: str | None = None


SortField = Literal["date", "amount"]
SortOrder = Literal["asc", "desc"]


def transaction_filters(
    category: Annotated[list[str], Query(description="Repeatable. Exact category name.")] = [],  # noqa: B006
    status: Annotated[list[PaymentStatus], Query(description="Repeatable.")] = [],  # noqa: B006
    date_from: Annotated[date | None, Query(description="Inclusive, IST calendar date")] = None,
    date_to: Annotated[date | None, Query(description="Inclusive, IST calendar date")] = None,
    amount_min: Annotated[Decimal | None, Query(ge=0)] = None,
    amount_max: Annotated[Decimal | None, Query(ge=0)] = None,
    q: Annotated[str | None, Query(max_length=100, description="Merchant name substring")] = None,
) -> TransactionFilters:
    if date_from and date_to and date_from > date_to:
        raise BadRequest("invalid_range", "date_from must be on or before date_to")
    if amount_min is not None and amount_max is not None and amount_min > amount_max:
        raise BadRequest("invalid_range", "amount_min must be less than or equal to amount_max")
    q = q.strip() if q else None
    return TransactionFilters(
        categories=sorted({c.strip() for c in category if c.strip()}),
        statuses=sorted(set(status), key=lambda s: s.value),
        date_from=date_from,
        date_to=date_to,
        amount_min=amount_min,
        amount_max=amount_max,
        q=q or None,
    )
