# Paylark

Pay card bills, earn reward coins, and see where your money goes.

Paylark is a slice of a consumer payments app. It covers a transactions dashboard over ~10k payments, spend analytics that cross-filter the table, and a rewards wallet with a redeem flow. The backend is a real API on PostgreSQL.

| | |
|---|---|
| **Live frontend** | _TODO: Vercel URL_ |
| **Live API** | _TODO: Render URL_ (`/docs` for OpenAPI) |
| **Demo video** | _TODO (optional)_ |

## Stack

- **Frontend:** Next.js 16 (App Router) with React 19 and TypeScript. TanStack Query handles server state and Recharts draws the monthly trend. CSS Modules sit on a small token system. The table, modal and drawer are hand-built, with no component library.
- **Backend:** Python with FastAPI and psycopg 3 (raw SQL, connection pool). The code is layered as routes → services → repositories.
- **Database:** PostgreSQL 18 with a normalised schema, a coin ledger, and a seed you run with one command.
- **Tests:** pytest against a real Postgres. They cover the redeem endpoint (success, 404, 409, 422, idempotency, concurrency, simulated failure), the coin rules and the seed's data cleaning.

## Run it locally (about 5 minutes)

Prerequisites: Docker, Python 3.12+ and Node 20.9+.

```bash
# 1. Postgres 18
docker compose up -d

# 2. API + seed
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python -m scripts.seed          # creates the schema and loads data/transactions.json  ← the seed command
uvicorn app.main:app --reload   # http://localhost:8000  (docs at /docs)

# 3. Frontend (new terminal)
cd frontend
cp .env.example .env.local
npm install
npm run dev                     # http://localhost:3000
```

The seed is idempotent: it drops and recreates the schema on every run. It prints a data-quality report showing rows loaded, rejected and normalised, and why.

On Debian/Ubuntu, if `python3 -m venv` complains about `ensurepip`, run `sudo apt install python3-venv` first.

**Using the real dataset:** put it at `backend/data/transactions.json`, or run `python -m scripts.seed --file /path/to/transactions.json`. The file in the repo is a generated stand-in (`scripts/generate_transactions.py`). See ASSUMPTIONS.md.

### Tests

```bash
docker compose exec db createdb -U paylark paylark_test   # once
cd backend && pip install -r requirements-dev.txt
TEST_DATABASE_URL=postgresql://paylark:paylark@localhost:5432/paylark_test pytest
```

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/transactions` | `page`, `page_size` (≤100), `sort=date\|amount`, `order`, `q` (merchant substring), repeatable `category` / `status`, `date_from`, `date_to`, `amount_min`, `amount_max` |
| GET | `/api/transactions/facets` | Categories plus amount and date bounds for the filter UI |
| GET | `/api/transactions/{id}` | One transaction |
| GET | `/api/analytics/categories` | Successful spend per category, with the same filters as the list |
| GET | `/api/analytics/monthly` | Successful spend per IST month, with the same filters |
| GET | `/api/wallet` | Balance, lifetime earned and lifetime redeemed |
| GET | `/api/rewards` | Catalogue |
| GET | `/api/rewards/redemptions` | Recent redemptions |
| POST | `/api/rewards/redeem` | `{"reward_id"}`, optional `Idempotency-Key` header. Returns **201** when created, **200** for an idempotent replay, **404** for an unknown or inactive reward, **409** for insufficient coins, **422** for a malformed request, and **503** for a simulated failure |

Every error uses one envelope: `{"error": {"code", "message", "details?"}}`.

## Deploying

- **Database:** Neon or Supabase Postgres (16+). Run the seed once from your machine: `DATABASE_URL=<hosted url> python -m scripts.seed`.
- **API:** Render, using the blueprint in `render.yaml` (Docker, `backend/`). Set `DATABASE_URL` and `CORS_ORIGINS=<frontend url>`.
- **Frontend:** Vercel with root directory `frontend`. Set `NEXT_PUBLIC_API_URL=<api url>`.

## Status

**Done**
- Server-side filtering (category, date range, amount range and status, combinable), debounced merchant search, sorting by date and amount, and pagination over the full dataset.
- Hand-built table with a sticky header and hover, focus, active, loading, refetching, empty and error states. It works down to 360px: on phones, hidden columns move into a secondary line and sorting moves into a select.
- Transaction detail drawer. It is a hand-built modal with a focus trap, Escape to close and focus restore, and it can be deep-linked with `?txn=`.
- Category breakdown and monthly trend charts with **two-way** cross-filtering. Clicking a chart filters the table, and table filters reshape the charts.
- All view state lives in the URL, so views can be shared, survive a refresh, and work with the back button.
- The coin balance is always visible in the header. The redeem flow is select → confirm → done, with an optimistic balance update, rollback on failure, and an idempotency key so retries can't double-spend.
- The backend rejects unknown, inactive or unaffordable rewards. Concurrent redeems are serialised with a row lock, and a `CHECK` constraint means the balance can never go negative.
- Postgres schema plus a one-command seed that cleans dirty data.
- Backend tests for redeem, coin rules and the seed.
- Dark mode (follows the system), keyboard support, semantic markup and reduced-motion support.

**Not done**
- No frontend unit tests. Interactions were checked by hand and with a headless-browser script, which isn't committed.
- No auth. The app is single-user (see ASSUMPTIONS.md).
- No virtualised "show all 10k" mode. Pagination was chosen instead (see DECISIONS.md).

**Known issues**
- The bars in the monthly chart are mouse-only. Keyboard and screen-reader users get the same filter through the month select in the card header.
- The seed is built around the placeholder file's shape. If the real `transactions.json` uses different field names, `clean()` in `scripts/seed.py` needs a mapping tweak.
- The Next.js dev-tools badge shows in development only.
