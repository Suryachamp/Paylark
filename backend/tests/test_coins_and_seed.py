from decimal import Decimal

from app.domain.coins import MAX_COINS_PER_TRANSACTION, coins_for
from scripts.seed import Report, clean


def test_coins_one_per_full_hundred_rupees():
    assert coins_for(Decimal("99.99"), "success") == 0
    assert coins_for(Decimal("100.00"), "success") == 1
    assert coins_for(Decimal("1999.99"), "success") == 19


def test_coins_capped_and_only_for_successful_payments():
    assert coins_for(Decimal("1000000"), "success") == MAX_COINS_PER_TRANSACTION
    for status in ("pending", "failed", "refunded"):
        assert coins_for(Decimal("5000"), status) == 0


def test_clean_normalises_and_rejects_dirty_rows():
    base = {"timestamp": "2026-01-01T10:00:00+05:30", "status": "success", "payment_method": "UPI"}
    rows = [
        {**base, "id": "a", "merchant": "Swiggy", "category": "Food & Dining", "amount": 250},
        {**base, "id": "b", "merchant": "Zomato", "category": "Food & Dining", "amount": 300},
        {**base, "id": "c", "merchant": "  ", "category": " FOOD & DINING ", "amount": "420.5"},
        {**base, "id": "a", "merchant": "Swiggy", "category": "Food & Dining", "amount": 250},  # duplicate
        {**base, "id": "d", "merchant": "X", "category": "Food & Dining", "amount": -10},
        {**base, "id": "e", "merchant": "X", "category": "Food & Dining", "amount": 10, "status": "weird"},
    ]
    report = Report()
    out = clean(rows, report)
    assert [r["id"] for r in out] == ["a", "b", "c"]
    c = out[2]
    assert c["category"] == "Food & Dining"
    assert c["merchant"] == "Unknown merchant"
    assert c["amount"] == Decimal("420.50")
    assert c["coins_earned"] == 4
    assert report.rejected == {"exact duplicate row": 1, "zero or negative amount": 1, "unknown status": 1}
