"""SQL for transactions and spend analytics. No business rules live here."""

from typing import Any

from psycopg import Connection
from psycopg.rows import DictRow

from app.filters import SortField, SortOrder, TransactionFilters

TZ = "Asia/Kolkata"

_BASE_FROM = """
    FROM transactions t
    JOIN merchants  m ON m.id = t.merchant_id
    JOIN categories c ON c.id = t.category_id
"""

_COLUMNS = """
    t.id, m.name AS merchant, c.name AS category, t.amount, t.currency, t.status,
    t.payment_method, t.card_issuer, t.card_last4, t.reference, t.description,
    t.failure_reason, t.occurred_at, t.coins_earned
"""

# Whitelist: user input never reaches ORDER BY directly. `id` breaks ties so
# pagination is stable when many rows share an amount or timestamp.
_SORT_SQL: dict[tuple[str, str], str] = {
    ("date", "desc"): "t.occurred_at DESC, t.id DESC",
    ("date", "asc"): "t.occurred_at ASC, t.id ASC",
    ("amount", "desc"): "t.amount DESC, t.id DESC",
    ("amount", "asc"): "t.amount ASC, t.id ASC",
}


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def build_where(user_id: int, f: TransactionFilters) -> tuple[str, dict[str, Any]]:
    """Every clause is a fixed string; only values travel as parameters."""
    clauses = ["t.user_id = %(user_id)s"]
    params: dict[str, Any] = {"user_id": user_id, "tz": TZ}
    if f.categories:
        clauses.append("c.name = ANY(%(categories)s)")
        params["categories"] = f.categories
    if f.statuses:
        clauses.append("t.status = ANY(%(statuses)s::payment_status[])")
        params["statuses"] = [s.value for s in f.statuses]
    if f.date_from:
        clauses.append("t.occurred_at >= (%(date_from)s::date)::timestamp AT TIME ZONE %(tz)s")
        params["date_from"] = f.date_from
    if f.date_to:
        clauses.append("t.occurred_at < (%(date_to)s::date + 1)::timestamp AT TIME ZONE %(tz)s")
        params["date_to"] = f.date_to
    if f.amount_min is not None:
        clauses.append("t.amount >= %(amount_min)s")
        params["amount_min"] = f.amount_min
    if f.amount_max is not None:
        clauses.append("t.amount <= %(amount_max)s")
        params["amount_max"] = f.amount_max
    if f.q:
        clauses.append("m.name ILIKE %(q)s ESCAPE '\\'")
        params["q"] = f"%{_escape_like(f.q)}%"
    return " AND ".join(clauses), params


def list_page(
    conn: Connection[DictRow],
    user_id: int,
    f: TransactionFilters,
    sort: SortField,
    order: SortOrder,
    limit: int,
    offset: int,
) -> tuple[list[DictRow], int]:
    where, params = build_where(user_id, f)
    total_row = conn.execute(f"SELECT count(*) AS n {_BASE_FROM} WHERE {where}", params).fetchone()
    total = total_row["n"] if total_row else 0
    if total == 0 or offset >= total:
        return [], total
    rows = conn.execute(
        f"SELECT {_COLUMNS} {_BASE_FROM} WHERE {where} "
        f"ORDER BY {_SORT_SQL[(sort, order)]} LIMIT %(limit)s OFFSET %(offset)s",
        {**params, "limit": limit, "offset": offset},
    ).fetchall()
    return rows, total


def get_one(conn: Connection[DictRow], user_id: int, txn_id: str) -> DictRow | None:
    return conn.execute(
        f"SELECT {_COLUMNS} {_BASE_FROM} WHERE t.user_id = %s AND t.id = %s", (user_id, txn_id)
    ).fetchone()


def facets(conn: Connection[DictRow], user_id: int) -> DictRow | None:
    return conn.execute(
        """
        SELECT
            (SELECT array_agg(name ORDER BY name) FROM categories) AS categories,
            min(amount) AS amount_min, max(amount) AS amount_max,
            (min(occurred_at) AT TIME ZONE %(tz)s)::date AS date_min,
            (max(occurred_at) AT TIME ZONE %(tz)s)::date AS date_max,
            count(*) AS total
        FROM transactions WHERE user_id = %(user_id)s
        """,
        {"user_id": user_id, "tz": TZ},
    ).fetchone()


# Spend = money that actually left the account, so analytics only ever count
# successful payments (intersected with whatever status filter is active).
_SPEND = "t.status = 'success'"


def spend_by_category(conn: Connection[DictRow], user_id: int, f: TransactionFilters) -> list[DictRow]:
    where, params = build_where(user_id, f)
    return conn.execute(
        f"""
        SELECT c.name AS category, sum(t.amount) AS total, count(*) AS count
        {_BASE_FROM} WHERE {where} AND {_SPEND}
        GROUP BY c.name ORDER BY total DESC
        """,
        params,
    ).fetchall()


def spend_by_month(conn: Connection[DictRow], user_id: int, f: TransactionFilters) -> list[DictRow]:
    where, params = build_where(user_id, f)
    return conn.execute(
        f"""
        SELECT to_char(date_trunc('month', t.occurred_at AT TIME ZONE %(tz)s), 'YYYY-MM') AS month,
               sum(t.amount) AS total, count(*) AS count
        {_BASE_FROM} WHERE {where} AND {_SPEND}
        GROUP BY 1 ORDER BY 1
        """,
        params,
    ).fetchall()
