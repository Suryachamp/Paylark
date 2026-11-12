from concurrent.futures import ThreadPoolExecutor

import psycopg


def balance(db: psycopg.Connection) -> tuple[int, int]:
    """(cached balance, ledger sum) — these must always agree."""
    row = db.execute(
        "SELECT (SELECT coin_balance FROM users WHERE id = 1), (SELECT coalesce(sum(delta), 0) FROM coin_ledger)"
    ).fetchone()
    db.commit()
    return row[0], row[1]


def test_redeem_success_debits_balance_and_writes_ledger(client, db, set_balance):
    set_balance(1000)
    res = client.post("/api/rewards/redeem", json={"reward_id": "swiggy-250"})
    assert res.status_code == 201
    body = res.json()
    assert body["balance"] == 750
    assert body["redemption"]["reward_id"] == "swiggy-250"
    assert len(body["redemption"]["code"]) == 14
    assert balance(db) == (750, 750)
    assert client.get("/api/wallet").json() == {"balance": 750, "lifetime_earned": 1000, "lifetime_redeemed": 250}


def test_redeem_rejects_insufficient_balance_without_side_effects(client, db, set_balance):
    set_balance(30)
    res = client.post("/api/rewards/redeem", json={"reward_id": "swiggy-250"})
    assert res.status_code == 409
    err = res.json()["error"]
    assert err["code"] == "insufficient_coins"
    assert err["details"] == {"balance": 30, "cost": 250, "shortfall": 220}
    assert balance(db) == (30, 30)
    assert db.execute("SELECT count(*) FROM redemptions").fetchone()[0] == 0


def test_redeem_rejects_unknown_reward(client, set_balance):
    set_balance(1000)
    res = client.post("/api/rewards/redeem", json={"reward_id": "does-not-exist"})
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "reward_not_found"


def test_redeem_rejects_inactive_reward(client, db, set_balance):
    set_balance(1000)
    db.execute("UPDATE rewards SET active = false WHERE id = 'swiggy-250'")
    db.commit()
    assert client.post("/api/rewards/redeem", json={"reward_id": "swiggy-250"}).status_code == 404


def test_redeem_validates_body(client):
    assert client.post("/api/rewards/redeem", json={}).status_code == 422
    assert client.post("/api/rewards/redeem", json={"reward_id": ""}).status_code == 422


def test_idempotency_key_replays_instead_of_double_spending(client, db, set_balance):
    set_balance(1000)
    headers = {"Idempotency-Key": "abc-123"}
    first = client.post("/api/rewards/redeem", json={"reward_id": "swiggy-250"}, headers=headers)
    second = client.post("/api/rewards/redeem", json={"reward_id": "swiggy-250"}, headers=headers)
    assert (first.status_code, second.status_code) == (201, 200)
    assert first.json()["redemption"]["id"] == second.json()["redemption"]["id"]
    assert balance(db) == (750, 750)


def test_concurrent_redeems_cannot_overspend(client, db, set_balance):
    # Enough for exactly two of the 250-coin reward; fire ten at once.
    set_balance(500)
    with ThreadPoolExecutor(max_workers=10) as pool:
        codes = list(pool.map(lambda _: client.post("/api/rewards/redeem", json={"reward_id": "swiggy-250"}).status_code, range(10)))
    assert codes.count(201) == 2
    assert codes.count(409) == 8
    assert balance(db) == (0, 0)


def test_simulated_failure_leaves_balance_untouched(client, db, set_balance):
    set_balance(1000)
    res = client.post("/api/rewards/redeem", json={"reward_id": "swiggy-250"}, headers={"X-Simulate-Failure": "1"})
    assert res.status_code == 503
    assert balance(db) == (1000, 1000)
