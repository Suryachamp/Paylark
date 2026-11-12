"""The rewards catalogue. Lives in code and is written to the `rewards` table by
the seed, so the DB stays the single source of truth at runtime."""

REWARDS: list[dict] = [
    {
        "id": "swiggy-250",
        "name": "Swiggy voucher",
        "description": "₹250 off your next Swiggy order. Valid 30 days.",
        "kind": "voucher",
        "cost_coins": 250,
        "value_inr": 250,
    },
    {
        "id": "amazon-500",
        "name": "Amazon Pay gift card",
        "description": "₹500 added to your Amazon Pay balance.",
        "kind": "voucher",
        "cost_coins": 500,
        "value_inr": 500,
    },
    {
        "id": "bms-movie-pair",
        "name": "Two movie tickets",
        "description": "A pair of BookMyShow tickets, up to ₹350 each.",
        "kind": "voucher",
        "cost_coins": 700,
        "value_inr": 700,
    },
    {
        "id": "cashback-1000",
        "name": "₹1,000 statement cashback",
        "description": "Credited against your next card bill within 3 working days.",
        "kind": "cashback",
        "cost_coins": 1000,
        "value_inr": 1000,
    },
    {
        "id": "lounge-pass",
        "name": "Airport lounge pass",
        "description": "One-time domestic lounge access for you and a guest.",
        "kind": "perk",
        "cost_coins": 2500,
        "value_inr": 2400,
    },
    {
        "id": "taj-getaway",
        "name": "Weekend getaway for two",
        "description": "Two nights at a partner resort, breakfast included. Flights not included.",
        "kind": "perk",
        "cost_coins": 300000,
        "value_inr": 60000,
    },
]
