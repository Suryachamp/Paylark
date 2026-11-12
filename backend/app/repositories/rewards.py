"""SQL for rewards, wallet balance, redemptions and the coin ledger."""

from psycopg import Connection
from psycopg.rows import DictRow


def list_active(conn: Connection[DictRow]) -> list[DictRow]:
    return conn.execute(
        "SELECT id, name, description, kind, cost_coins, value_inr FROM rewards WHERE active ORDER BY cost_coins"
    ).fetchall()


def get_active(conn: Connection[DictRow], reward_id: str) -> DictRow | None:
    return conn.execute(
        "SELECT id, name, description, kind, cost_coins, value_inr FROM rewards WHERE id = %s AND active",
        (reward_id,),
    ).fetchone()


def wallet(conn: Connection[DictRow], user_id: int) -> DictRow | None:
    return conn.execute(
        """
        SELECT u.coin_balance AS balance,
               coalesce(sum(l.delta) FILTER (WHERE l.delta > 0), 0)  AS lifetime_earned,
               coalesce(-sum(l.delta) FILTER (WHERE l.delta < 0), 0) AS lifetime_redeemed
        FROM users u LEFT JOIN coin_ledger l ON l.user_id = u.id
        WHERE u.id = %s GROUP BY u.id
        """,
        (user_id,),
    ).fetchone()


def lock_balance(conn: Connection[DictRow], user_id: int) -> int | None:
    """Row-lock the user for the rest of the DB transaction so concurrent
    redeems are serialised and can't both spend the same coins."""
    row = conn.execute("SELECT coin_balance FROM users WHERE id = %s FOR UPDATE", (user_id,)).fetchone()
    return row["coin_balance"] if row else None


_REDEMPTION_COLUMNS = "r.id, r.reward_id, w.name AS reward_name, r.cost_coins, r.code, r.created_at"


def find_by_idempotency_key(conn: Connection[DictRow], user_id: int, key: str) -> DictRow | None:
    return conn.execute(
        f"SELECT {_REDEMPTION_COLUMNS} FROM redemptions r JOIN rewards w ON w.id = r.reward_id "
        "WHERE r.user_id = %s AND r.idempotency_key = %s",
        (user_id, key),
    ).fetchone()


def insert_redemption(
    conn: Connection[DictRow], user_id: int, reward_id: str, cost: int, code: str, idempotency_key: str | None
) -> DictRow:
    row = conn.execute(
        """
        INSERT INTO redemptions (user_id, reward_id, cost_coins, code, idempotency_key)
        VALUES (%s, %s, %s, %s, %s) RETURNING id
        """,
        (user_id, reward_id, cost, code, idempotency_key),
    ).fetchone()
    assert row is not None
    conn.execute(
        "INSERT INTO coin_ledger (user_id, delta, reason, redemption_id) VALUES (%s, %s, 'redeem', %s)",
        (user_id, -cost, row["id"]),
    )
    result = conn.execute(
        f"SELECT {_REDEMPTION_COLUMNS} FROM redemptions r JOIN rewards w ON w.id = r.reward_id WHERE r.id = %s",
        (row["id"],),
    ).fetchone()
    assert result is not None
    return result


def debit_balance(conn: Connection[DictRow], user_id: int, amount: int) -> int:
    row = conn.execute(
        "UPDATE users SET coin_balance = coin_balance - %s WHERE id = %s RETURNING coin_balance",
        (amount, user_id),
    ).fetchone()
    assert row is not None
    return row["coin_balance"]


def recent_redemptions(conn: Connection[DictRow], user_id: int, limit: int = 20) -> list[DictRow]:
    return conn.execute(
        f"SELECT {_REDEMPTION_COLUMNS} FROM redemptions r JOIN rewards w ON w.id = r.reward_id "
        "WHERE r.user_id = %s ORDER BY r.created_at DESC LIMIT %s",
        (user_id, limit),
    ).fetchall()
