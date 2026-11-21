-- Paylark schema (PostgreSQL 16+; developed against 18).
-- Applied by `python -m scripts.seed`, which drops and recreates everything.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

DROP TABLE IF EXISTS coin_ledger, redemptions, rewards, transactions, merchants, categories, users CASCADE;
DROP TYPE IF EXISTS payment_status, ledger_reason CASCADE;

CREATE TYPE payment_status AS ENUM ('success', 'pending', 'failed', 'refunded');
CREATE TYPE ledger_reason  AS ENUM ('earn', 'redeem');

-- The app is single-user for now, but everything hangs off a user so adding
-- auth later doesn't mean reshaping the data.
CREATE TABLE users (
    id            serial PRIMARY KEY,
    name          text        NOT NULL,
    email         text        NOT NULL UNIQUE,
    -- Denormalised running total of coin_ledger.delta. Updated in the same
    -- transaction as every ledger insert; the CHECK is the last line of
    -- defence against overspending even if application logic is wrong.
    coin_balance  integer     NOT NULL DEFAULT 0 CHECK (coin_balance >= 0),
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE categories (
    id    smallserial PRIMARY KEY,
    name  text NOT NULL UNIQUE
);

CREATE TABLE merchants (
    id    serial PRIMARY KEY,
    name  text NOT NULL UNIQUE
);
-- Merchant search is a substring ILIKE as the user types.
CREATE INDEX merchants_name_trgm ON merchants USING gin (name gin_trgm_ops);

CREATE TABLE transactions (
    id              text           PRIMARY KEY,          -- id from the source file
    user_id         integer        NOT NULL REFERENCES users(id),
    merchant_id     integer        NOT NULL REFERENCES merchants(id),
    category_id     smallint       NOT NULL REFERENCES categories(id),
    amount          numeric(12, 2) NOT NULL CHECK (amount > 0),
    currency        char(3)        NOT NULL DEFAULT 'INR',
    status          payment_status NOT NULL,
    payment_method  text           NOT NULL,
    card_issuer     text,
    card_last4      char(4),
    reference       text,
    description     text,
    failure_reason  text,
    occurred_at     timestamptz    NOT NULL,
    coins_earned    integer        NOT NULL DEFAULT 0 CHECK (coins_earned >= 0)
);
-- Default listing (newest first) and the two sortable columns.
CREATE INDEX transactions_user_time   ON transactions (user_id, occurred_at DESC, id DESC);
CREATE INDEX transactions_user_amount ON transactions (user_id, amount DESC, id DESC);
CREATE INDEX transactions_category    ON transactions (category_id);
CREATE INDEX transactions_merchant    ON transactions (merchant_id);

CREATE TABLE rewards (
    id           text        PRIMARY KEY,               -- slug, e.g. 'amazon-500'
    name         text        NOT NULL,
    description  text        NOT NULL,
    kind         text        NOT NULL,                  -- voucher | cashback | perk
    cost_coins   integer     NOT NULL CHECK (cost_coins > 0),
    value_inr    numeric(10, 2) NOT NULL,
    active       boolean     NOT NULL DEFAULT true
);

CREATE TABLE redemptions (
    id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          integer     NOT NULL REFERENCES users(id),
    reward_id        text        NOT NULL REFERENCES rewards(id),
    cost_coins       integer     NOT NULL CHECK (cost_coins > 0),  -- price at time of redeem
    code             text        NOT NULL,
    idempotency_key  text,
    created_at       timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, idempotency_key)
);

-- Append-only audit trail; users.coin_balance must always equal SUM(delta).
CREATE TABLE coin_ledger (
    id              bigserial     PRIMARY KEY,
    user_id         integer       NOT NULL REFERENCES users(id),
    delta           integer       NOT NULL CHECK (delta <> 0),
    reason          ledger_reason NOT NULL,
    transaction_id  text          UNIQUE REFERENCES transactions(id),
    redemption_id   uuid          UNIQUE REFERENCES redemptions(id),
    created_at      timestamptz   NOT NULL DEFAULT now(),
    CHECK (
        (reason = 'earn'   AND delta > 0 AND transaction_id IS NOT NULL AND redemption_id IS NULL) OR
        (reason = 'redeem' AND delta < 0 AND redemption_id  IS NOT NULL AND transaction_id IS NULL)
    )
);
CREATE INDEX coin_ledger_user ON coin_ledger (user_id, created_at DESC);
