"""Redeem flow and wallet. All balance changes happen inside one DB transaction
with the user row locked, so the balance can never go negative or drift from
the ledger, even with concurrent requests or retries."""

import secrets

from psycopg import Connection
from psycopg.rows import DictRow

from app.errors import Conflict, NotFound
from app.repositories import rewards as repo
from app.schemas import RedeemResponse, Redemption, Reward, Wallet

_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I confusion


def _voucher_code() -> str:
    raw = "".join(secrets.choice(_CODE_ALPHABET) for _ in range(12))
    return "-".join(raw[i : i + 4] for i in range(0, 12, 4))


def catalogue(conn: Connection[DictRow]) -> list[Reward]:
    return [Reward.model_validate(r) for r in repo.list_active(conn)]


def get_wallet(conn: Connection[DictRow], user_id: int) -> Wallet:
    row = repo.wallet(conn, user_id)
    if row is None:
        raise NotFound("user_not_found", "User not found")
    return Wallet.model_validate(row)


def history(conn: Connection[DictRow], user_id: int) -> list[Redemption]:
    return [Redemption.model_validate(r) for r in repo.recent_redemptions(conn, user_id)]


def redeem(
    conn: Connection[DictRow], user_id: int, reward_id: str, idempotency_key: str | None
) -> tuple[RedeemResponse, bool]:
    """Returns (response, created). `created` is False when an earlier request
    with the same idempotency key already succeeded and we replay its result."""
    with conn.transaction():
        balance = repo.lock_balance(conn, user_id)
        if balance is None:
            raise NotFound("user_not_found", "User not found")

        # Checked after taking the lock so two identical retries can't both pass.
        if idempotency_key:
            existing = repo.find_by_idempotency_key(conn, user_id, idempotency_key)
            if existing is not None:
                return RedeemResponse(redemption=Redemption.model_validate(existing), balance=balance), False

        reward = repo.get_active(conn, reward_id)
        if reward is None:
            raise NotFound("reward_not_found", f"No active reward with id '{reward_id}'")

        cost = reward["cost_coins"]
        if balance < cost:
            raise Conflict(
                "insufficient_coins",
                f"This reward costs {cost:,} coins but your balance is {balance:,}.",
                {"balance": balance, "cost": cost, "shortfall": cost - balance},
            )

        row = repo.insert_redemption(conn, user_id, reward_id, cost, _voucher_code(), idempotency_key)
        new_balance = repo.debit_balance(conn, user_id, cost)
        return RedeemResponse(redemption=Redemption.model_validate(row), balance=new_balance), True
