from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import Conn, UserId
from app.filters import SortField, SortOrder, TransactionFilters, transaction_filters
from app.schemas import CategorySpend, Facets, MonthlySpend, Transaction, TransactionPage
from app.services import transactions as service

router = APIRouter(prefix="/api", tags=["transactions"])
Filters = Annotated[TransactionFilters, Depends(transaction_filters)]


@router.get("/transactions", response_model=TransactionPage)
def list_transactions(
    conn: Conn,
    user_id: UserId,
    filters: Filters,
    sort: SortField = "date",
    order: SortOrder = "desc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> TransactionPage:
    return service.list_transactions(conn, user_id, filters, sort, order, page, page_size)


@router.get("/transactions/facets", response_model=Facets)
def facets(conn: Conn, user_id: UserId) -> Facets:
    """Values the filter UI needs: categories, statuses, amount and date bounds."""
    return service.get_facets(conn, user_id)


@router.get("/transactions/{txn_id}", response_model=Transaction)
def get_transaction(txn_id: str, conn: Conn, user_id: UserId) -> Transaction:
    return service.get_transaction(conn, user_id, txn_id)


@router.get("/analytics/categories", response_model=list[CategorySpend], tags=["analytics"])
def spend_by_category(conn: Conn, user_id: UserId, filters: Filters) -> list[CategorySpend]:
    """Successful spend per category for the same filters the table uses."""
    return service.spend_by_category(conn, user_id, filters)


@router.get("/analytics/monthly", response_model=list[MonthlySpend], tags=["analytics"])
def spend_by_month(conn: Conn, user_id: UserId, filters: Filters) -> list[MonthlySpend]:
    """Successful spend per calendar month (IST) for the same filters the table uses."""
    return service.spend_by_month(conn, user_id, filters)
