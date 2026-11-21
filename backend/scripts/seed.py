"""Create the schema and load transactions + rewards in one go.

    python -m scripts.seed                       # uses data/transactions.json
    python -m scripts.seed --file path/to.json   # any file with the same shape

Idempotent: drops and recreates every table, so it is safe to re-run. Reads
DATABASE_URL from the environment or backend/.env.

The raw file is not trusted. Each row is normalised or rejected, and a short
data-quality report is printed at the end (also see ASSUMPTIONS.md).
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

import psycopg

from app.config import get_settings
from app.domain.catalogue import REWARDS
from app.domain.coins import coins_for

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "db" / "schema.sql"
DEFAULT_DATA = ROOT / "data" / "transactions.json"
IST = timezone(timedelta(hours=5, minutes=30))
STATUSES = {"success", "pending", "failed", "refunded"}
STATUS_ALIASES = {"completed": "success", "successful": "success", "failure": "failed", "processing": "pending"}
UNKNOWN_MERCHANT = "Unknown merchant"


@dataclass
class Report:
    read: int = 0
    loaded: int = 0
    rejected: Counter[str] = field(default_factory=Counter)
    fixed: Counter[str] = field(default_factory=Counter)

    def print(self) -> None:
        print(f"  rows read      {self.read:>7,}")
        print(f"  rows loaded    {self.loaded:>7,}")
        for reason, n in self.rejected.most_common():
            print(f"  rejected       {n:>7,}  {reason}")
        for reason, n in self.fixed.most_common():
            print(f"  normalised     {n:>7,}  {reason}")


def _canonical_categories(rows: list[dict[str, Any]]) -> dict[str, str]:
    """Map case/whitespace variants to the most common spelling of each category."""
    spellings: dict[str, Counter[str]] = {}
    for r in rows:
        raw = r.get("category")
        if isinstance(raw, str) and raw.strip():
            spellings.setdefault(raw.strip().casefold(), Counter())[raw.strip()] += 1
    return {key: counts.most_common(1)[0][0] for key, counts in spellings.items()}


def _parse_amount(value: Any) -> Decimal | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        amount = Decimal(str(value).replace(",", "").strip())
    except InvalidOperation:
        return None
    return amount.quantize(Decimal("0.01")) if amount.is_finite() else None


def _parse_time(value: Any) -> tuple[datetime | None, bool]:
    """Returns (timestamp, assumed_ist). Naive timestamps are taken as IST."""
    if not isinstance(value, str):
        return None, False
    try:
        ts = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None, False
    return (ts, False) if ts.tzinfo else (ts.replace(tzinfo=IST), True)


def clean(rows: list[dict[str, Any]], report: Report) -> list[dict[str, Any]]:
    categories = _canonical_categories(rows)
    seen: dict[str, dict[str, Any]] = {}
    out: list[dict[str, Any]] = []

    for raw in rows:
        report.read += 1
        txn_id = str(raw.get("id") or "").strip()
        if not txn_id:
            report.rejected["missing id"] += 1
            continue
        if txn_id in seen:
            reason = "exact duplicate row" if seen[txn_id] == raw else "duplicate id with different data (kept first)"
            report.rejected[reason] += 1
            continue
        seen[txn_id] = raw

        amount = _parse_amount(raw.get("amount"))
        if amount is None:
            report.rejected["unparseable amount"] += 1
            continue
        if amount <= 0:
            report.rejected["zero or negative amount"] += 1
            continue
        if not isinstance(raw.get("amount"), (int, float)):
            report.fixed["amount given as string"] += 1

        occurred_at, assumed_ist = _parse_time(raw.get("timestamp") or raw.get("date"))
        if occurred_at is None:
            report.rejected["unparseable timestamp"] += 1
            continue
        if assumed_ist:
            report.fixed["timestamp without timezone (assumed IST)"] += 1

        status = str(raw.get("status") or "").strip().lower()
        status = STATUS_ALIASES.get(status, status)
        if status not in STATUSES:
            report.rejected["unknown status"] += 1
            continue

        cat_raw = raw.get("category")
        category = categories.get(cat_raw.strip().casefold()) if isinstance(cat_raw, str) and cat_raw.strip() else None
        if category is None:
            category = "Uncategorised"
            report.fixed["missing category"] += 1
        elif category != cat_raw:
            report.fixed["category casing/whitespace"] += 1

        merchant = raw.get("merchant")
        merchant = merchant.strip() if isinstance(merchant, str) else ""
        if not merchant:
            merchant = UNKNOWN_MERCHANT
            report.fixed["missing merchant name"] += 1

        card = raw.get("card") if isinstance(raw.get("card"), dict) else {}
        out.append(
            {
                "id": txn_id,
                "merchant": merchant,
                "category": category,
                "amount": amount,
                "currency": str(raw.get("currency") or "INR").upper()[:3],
                "status": status,
                "payment_method": str(raw.get("payment_method") or "Unknown").strip(),
                "card_issuer": card.get("issuer"),
                "card_last4": card.get("last4"),
                "reference": raw.get("reference"),
                "description": raw.get("description"),
                "failure_reason": raw.get("failure_reason"),
                "occurred_at": occurred_at,
                "coins_earned": coins_for(amount, status),
            }
        )
    report.loaded = len(out)
    return out


def load(conn: psycopg.Connection[Any], rows: list[dict[str, Any]]) -> None:
    conn.execute(SCHEMA.read_text())
    user_id = conn.execute(
        "INSERT INTO users (name, email) VALUES ('Demo User', 'demo@paylark.app') RETURNING id"
    ).fetchone()[0]

    cat_ids = {
        name: conn.execute("INSERT INTO categories (name) VALUES (%s) RETURNING id", (name,)).fetchone()[0]
        for name in sorted({r["category"] for r in rows})
    }
    merchant_ids = {
        name: conn.execute("INSERT INTO merchants (name) VALUES (%s) RETURNING id", (name,)).fetchone()[0]
        for name in sorted({r["merchant"] for r in rows})
    }

    columns = (
        "id, user_id, merchant_id, category_id, amount, currency, status, payment_method, card_issuer, "
        "card_last4, reference, description, failure_reason, occurred_at, coins_earned"
    )
    with conn.cursor() as cur, cur.copy(f"COPY transactions ({columns}) FROM STDIN") as copy:
        for r in rows:
            copy.write_row(
                (
                    r["id"], user_id, merchant_ids[r["merchant"]], cat_ids[r["category"]], r["amount"],
                    r["currency"], r["status"], r["payment_method"], r["card_issuer"], r["card_last4"],
                    r["reference"], r["description"], r["failure_reason"], r["occurred_at"], r["coins_earned"],
                )
            )

    # Every coin is backed by a ledger row; the balance is derived from them.
    conn.execute(
        """
        INSERT INTO coin_ledger (user_id, delta, reason, transaction_id, created_at)
        SELECT user_id, coins_earned, 'earn', id, occurred_at FROM transactions WHERE coins_earned > 0
        """
    )
    conn.execute(
        "UPDATE users u SET coin_balance = (SELECT coalesce(sum(delta), 0) FROM coin_ledger WHERE user_id = u.id)"
    )

    with conn.cursor() as cur:
        cur.executemany(
            """
            INSERT INTO rewards (id, name, description, kind, cost_coins, value_inr)
            VALUES (%(id)s, %(name)s, %(description)s, %(kind)s, %(cost_coins)s, %(value_inr)s)
            """,
            REWARDS,
        )
    conn.execute("ANALYZE")


def main() -> None:
    parser = argparse.ArgumentParser(description="Create schema and seed data.")
    parser.add_argument("--file", type=Path, default=DEFAULT_DATA)
    args = parser.parse_args()

    if not args.file.exists():
        sys.exit(f"Data file not found: {args.file}\nRun `python scripts/generate_transactions.py` or pass --file.")

    raw = json.loads(args.file.read_text())
    if isinstance(raw, dict):  # tolerate {"transactions": [...]}
        raw = raw.get("transactions") or raw.get("data") or []
    if not isinstance(raw, list):
        sys.exit("Expected a JSON array of transactions.")

    report = Report()
    rows = clean(raw, report)

    url = get_settings().database_url
    print(f"Seeding {url.rsplit('@', 1)[-1]} from {args.file.name}")
    with psycopg.connect(url) as conn:
        load(conn, rows)
        balance = conn.execute("SELECT coin_balance FROM users").fetchone()[0]

    report.print()
    print(f"  coin balance   {balance:>7,}")
    print("Done.")


if __name__ == "__main__":
    main()
