from math import ceil

from psycopg import Connection
from psycopg.rows import DictRow

from app.errors import NotFound
from app.filters import SortField, SortOrder, TransactionFilters
from app.repositories import transactions as repo
from app.schemas import CategorySpend, Facets, MonthlySpend, PaymentStatus, Transaction, TransactionPage


def list_transactions(
    conn: Connection[DictRow],
    user_id: int,
    f: TransactionFilters,
    sort: SortField,
    order: SortOrder,
    page: int,
    page_size: int,
) -> TransactionPage:
    rows, total = repo.list_page(conn, user_id, f, sort, order, limit=page_size, offset=(page - 1) * page_size)
    return TransactionPage(
        items=[Transaction.model_validate(r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, ceil(total / page_size)),
    )


def get_transaction(conn: Connection[DictRow], user_id: int, txn_id: str) -> Transaction:
    row = repo.get_one(conn, user_id, txn_id)
    if row is None:
        raise NotFound("transaction_not_found", f"No transaction with id '{txn_id}'")
    return Transaction.model_validate(row)


def get_facets(conn: Connection[DictRow], user_id: int) -> Facets:
    row = repo.facets(conn, user_id)
    if row is None or row["total"] == 0:
        raise NotFound("no_data", "No transactions found. Has the database been seeded?")
    return Facets(**row, statuses=list(PaymentStatus))


def spend_by_category(conn: Connection[DictRow], user_id: int, f: TransactionFilters) -> list[CategorySpend]:
    return [CategorySpend.model_validate(r) for r in repo.spend_by_category(conn, user_id, f)]


def spend_by_month(conn: Connection[DictRow], user_id: int, f: TransactionFilters) -> list[MonthlySpend]:
    return [MonthlySpend.model_validate(r) for r in repo.spend_by_month(conn, user_id, f)]
