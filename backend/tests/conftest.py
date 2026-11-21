"""Tests run against a real Postgres (the behaviour under test is transactional).

Point TEST_DATABASE_URL at a throwaway database; it is wiped on every run.
    TEST_DATABASE_URL=postgresql://paylark:paylark@localhost:5432/paylark_test pytest
"""

import os
from collections.abc import Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient

TEST_DB = os.environ.get("TEST_DATABASE_URL", "postgresql://paylark:paylark@localhost:5432/paylark_test")
os.environ["DATABASE_URL"] = TEST_DB  # must be set before the app reads settings

from scripts.seed import Report, clean, load  # noqa: E402

# Three successful ₹1,000 payments => 30 coins. Cheapest reward costs 250.
ROWS = [
    {
        "id": f"t{i}",
        "timestamp": "2026-01-0{}T10:00:00+05:30".format(i + 1),
        "merchant": "Swiggy",
        "category": "Food & Dining",
        "amount": 1000,
        "status": "success",
        "payment_method": "UPI",
    }
    for i in range(3)
]


@pytest.fixture
def db() -> Iterator[psycopg.Connection]:
    try:
        conn = psycopg.connect(TEST_DB, connect_timeout=3)
    except psycopg.OperationalError as exc:
        pytest.skip(f"test database unavailable: {exc}")
    with conn:
        load(conn, clean([dict(r) for r in ROWS], Report()))
        conn.commit()
        yield conn


@pytest.fixture
def set_balance(db: psycopg.Connection):
    def _set(coins: int) -> None:
        # Keep ledger and balance consistent: one synthetic earn row.
        db.execute("DELETE FROM coin_ledger")
        db.execute("UPDATE transactions SET coins_earned = 0")
        db.execute("UPDATE transactions SET coins_earned = %s WHERE id = 't0'", (coins,))
        db.execute("INSERT INTO coin_ledger (user_id, delta, reason, transaction_id) VALUES (1, %s, 'earn', 't0')", (coins,))
        db.execute("UPDATE users SET coin_balance = %s", (coins,))
        db.commit()

    return _set


@pytest.fixture
def client(db: psycopg.Connection) -> Iterator[TestClient]:
    from app.main import app

    with TestClient(app) as c:
        yield c


