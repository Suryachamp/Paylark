"""Reward-coin earning rules. Pure functions, shared by the seed and the API."""

from decimal import Decimal

RUPEES_PER_COIN = Decimal(100)
MAX_COINS_PER_TRANSACTION = 200  # i.e. spend above ₹20,000 earns no extra coins
EARNING_STATUSES = frozenset({"success"})


def coins_for(amount: Decimal, status: str) -> int:
    """1 coin per full ₹100 of a successful payment, capped per transaction."""
    if status not in EARNING_STATUSES or amount <= 0:
        return 0
    return min(int(amount // RUPEES_PER_COIN), MAX_COINS_PER_TRANSACTION)
