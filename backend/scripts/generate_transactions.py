"""Generate a placeholder `transactions.json` (~10k rows).

The real dataset ships with the assignment email. Until it is dropped into
`backend/data/transactions.json`, this script produces a file with a plausible
shape so the rest of the stack can be built and demoed.

It deliberately injects a handful of data-quality problems that real exports
tend to have (inconsistent category casing, amounts as strings, duplicate ids,
missing merchants, non-positive amounts). `seed.py` is responsible for
normalising or rejecting these and reporting what it did.

Usage:
    python scripts/generate_transactions.py [--count 10000] [--out data/transactions.json]
"""

from __future__ import annotations

import argparse
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

IST = timezone(timedelta(hours=5, minutes=30))

# merchant -> (category, typical amount low, high)
MERCHANTS: dict[str, tuple[str, int, int]] = {
    "Swiggy": ("Food & Dining", 150, 1200),
    "Zomato": ("Food & Dining", 150, 1400),
    "Starbucks": ("Food & Dining", 250, 900),
    "Domino's Pizza": ("Food & Dining", 300, 1500),
    "Haldiram's": ("Food & Dining", 120, 800),
    "BigBasket": ("Groceries", 400, 4500),
    "Blinkit": ("Groceries", 150, 2500),
    "Zepto": ("Groceries", 150, 2200),
    "DMart": ("Groceries", 800, 6000),
    "Amazon": ("Shopping", 300, 15000),
    "Flipkart": ("Shopping", 300, 18000),
    "Myntra": ("Shopping", 600, 7000),
    "Ajio": ("Shopping", 500, 6000),
    "Croma": ("Electronics", 1500, 65000),
    "Reliance Digital": ("Electronics", 1200, 55000),
    "Apple Store": ("Electronics", 4000, 140000),
    "Uber": ("Travel", 120, 1500),
    "Ola": ("Travel", 100, 1300),
    "IndiGo": ("Travel", 3500, 22000),
    "IRCTC": ("Travel", 400, 4500),
    "MakeMyTrip": ("Travel", 2500, 45000),
    "Indian Oil": ("Fuel", 500, 4000),
    "HP Petrol Pump": ("Fuel", 500, 3500),
    "Shell": ("Fuel", 700, 4500),
    "Netflix": ("Entertainment", 149, 649),
    "Spotify": ("Entertainment", 119, 179),
    "BookMyShow": ("Entertainment", 250, 2400),
    "PVR INOX": ("Entertainment", 300, 1800),
    "Airtel": ("Utilities", 299, 1499),
    "Jio": ("Utilities", 239, 999),
    "Tata Power": ("Utilities", 800, 6500),
    "BESCOM": ("Utilities", 600, 5000),
    "Apollo Pharmacy": ("Health", 150, 3500),
    "Practo": ("Health", 300, 1500),
    "Cult.fit": ("Health", 999, 12000),
    "HDFC Credit Card": ("Bill Payment", 5000, 90000),
    "ICICI Credit Card": ("Bill Payment", 4000, 80000),
    "SBI Card": ("Bill Payment", 3000, 70000),
    "Axis Credit Card": ("Bill Payment", 3000, 60000),
    "Unacademy": ("Education", 1500, 25000),
    "Coursera": ("Education", 2000, 9000),
}

# Category weights roughly shaped like a real card statement: lots of small
# food/grocery/travel, fewer large electronics and bill payments.
WEIGHTS: dict[str, float] = {
    "Food & Dining": 24,
    "Groceries": 17,
    "Shopping": 13,
    "Travel": 11,
    "Fuel": 8,
    "Entertainment": 7,
    "Utilities": 7,
    "Health": 5,
    "Bill Payment": 4,
    "Education": 2,
    "Electronics": 2,
}

STATUSES = ["success", "pending", "failed", "refunded"]
STATUS_WEIGHTS = [86, 4, 7, 3]
METHODS = ["Credit Card", "UPI", "Net Banking", "Debit Card"]
METHOD_WEIGHTS = [62, 26, 7, 5]
CARDS = [("HDFC Bank", "4821"), ("ICICI Bank", "1093"), ("SBI Card", "7745"), ("Axis Bank", "3302")]


def _amount(rng: random.Random, low: int, high: int) -> float:
    # Skew towards the low end (log-uniform), keep paise.
    value = low * (high / low) ** rng.random()
    return round(value, 2) if rng.random() < 0.7 else float(round(value))


def generate(count: int, seed: int) -> list[dict]:
    rng = random.Random(seed)
    end = datetime(2026, 10, 31, 23, 59, tzinfo=IST)
    start = end - timedelta(days=365)
    by_category: dict[str, list[str]] = {}
    for name, (cat, _, _) in MERCHANTS.items():
        by_category.setdefault(cat, []).append(name)
    categories = list(WEIGHTS)
    cat_weights = list(WEIGHTS.values())

    rows: list[dict] = []
    for i in range(1, count + 1):
        category = rng.choices(categories, cat_weights)[0]
        merchant = rng.choice(by_category[category])
        _, low, high = MERCHANTS[merchant]
        ts = start + timedelta(seconds=rng.randint(0, int((end - start).total_seconds())))
        status = rng.choices(STATUSES, STATUS_WEIGHTS)[0]
        method = "Net Banking" if category == "Bill Payment" else rng.choices(METHODS, METHOD_WEIGHTS)[0]
        issuer, last4 = rng.choice(CARDS)
        row = {
            "id": f"txn_{i:06d}",
            "timestamp": ts.isoformat(timespec="seconds"),
            "merchant": merchant,
            "category": category,
            "amount": _amount(rng, low, high),
            "currency": "INR",
            "status": status,
            "payment_method": method,
            "card": {"issuer": issuer, "last4": last4} if method == "Credit Card" else None,
            "reference": f"REF{rng.randint(10**9, 10**10 - 1)}",
            "description": f"{'Bill payment' if category == 'Bill Payment' else 'Payment'} to {merchant}",
        }
        if status == "failed":
            row["failure_reason"] = rng.choice(
                ["Insufficient funds", "Bank server timeout", "OTP not entered", "Card declined"]
            )
        rows.append(row)

    # ---- Inject realistic dirt -------------------------------------------
    def pick(n: int) -> list[dict]:
        return rng.sample(rows, n)

    for r in pick(120):  # inconsistent casing / whitespace in categories
        r["category"] = rng.choice([r["category"].upper(), r["category"].lower(), f" {r['category']} "])
    for r in pick(80):  # amounts serialised as strings
        r["amount"] = f"{r['amount']}"
    for r in pick(25):  # missing merchant names
        r["merchant"] = rng.choice([None, "", "  "])
    for r in pick(12):  # zero / negative amounts (reversals mis-exported)
        r["amount"] = rng.choice([0, -abs(float(r["amount"]))])
    for r in pick(15):  # timestamps without offset (assumed IST)
        r["timestamp"] = r["timestamp"][:19]
    dupes = [dict(r) for r in pick(30)]  # exact duplicate rows
    rows.extend(dupes)
    rng.shuffle(rows)
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--count", type=int, default=10_000)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parents[1] / "data" / "transactions.json")
    args = parser.parse_args()
    rows = generate(args.count, args.seed)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(rows, indent=1, ensure_ascii=False))
    print(f"Wrote {len(rows)} rows to {args.out}")


if __name__ == "__main__":
    main()
