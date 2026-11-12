# Decisions

These are the technical choices that mattered, each with the reason behind it.

## Frontend

**Server-side pagination, not virtualisation.**
- The brief prefers doing the work on the server. Pagination means the browser never holds more than 100 rows, so the table stays fast however big the data grows.
- Every filter and sort runs in Postgres with indexes. Each page is about 25 rows / ~10 KB instead of a multi-MB payload.
- Virtualisation would only make sense with all 10k rows on the client, and then the database wouldn't be doing the filtering.
- Trade-off: you can't scroll smoothly through everything. Paging with a "rows per page" option and sorting covers the real tasks ("find that payment", "biggest spends").

**The URL is the source of truth for view state.**
- Filters, sort, page, page size and the open transaction all live in the query string.
- Views can be shared, survive a refresh, and work with Back (opening the drawer pushes a history entry). No global store is needed.
- `useTableState()` is the only code that reads or writes it.

**TanStack Query for server state; no Redux or Zustand.**
- Everything stateful is either in the URL or server data. React Query provides caching, request cancellation (`signal`), `keepPreviousData` so the table doesn't flash skeletons on every keystroke, and the mutation lifecycle that makes optimistic updates simple.

**Optimistic redeem with rollback.**
- `onMutate` cancels in-flight wallet fetches, snapshots the wallet and subtracts the cost.
- `onError` restores the snapshot.
- `onSuccess` writes the server's balance, so its number wins over our arithmetic.
- `onSettled` refetches the wallet. The UI always converges to the truth.
- Each confirm dialog creates one `Idempotency-Key`, so "Try again" after a network drop cannot charge twice.

**Two-way cross-filtering follows the crossfilter convention.**
- Each chart applies every filter *except the one it controls*.
- With "Travel" selected, the category chart still shows every category (Travel highlighted) instead of collapsing to a single bar, and the monthly chart doesn't shrink to one month when you pick a month.
- The analytics endpoints reuse the list endpoint's filter parser, so table and charts can't disagree.

**Category chart is HTML, not SVG.**
- Each bar is a real `<button aria-pressed>`: focusable, readable by screen readers, and long names never get clipped.
- The monthly trend uses Recharts (SVG) and pairs it with a month `<select>` for keyboard users.

**Hand-built table and modal; a small design system.**
- Tokens (`styles/tokens.css`) define colour (light and dark), spacing, type, radius, shadow, motion and z-index. Components only use tokens.
- `DataTable<T>` is generic and takes column definitions with a responsive `priority`, so it holds together at 360px without a separate mobile component.
- `Modal` handles portal, focus trap, Escape, focus restore and scroll lock, and has `dialog` and `drawer` variants.

**Browser-only rendering for cache-driven components.**
- The balance pill and the rewards page use React 19.3's `use(browser())` inside a Suspense boundary.
- Without it, the header's wallet query could finish before the rewards section hydrated, and React would see different HTML on server and client.

## Backend

**FastAPI + psycopg 3 with raw SQL, no ORM.**
- The interesting queries (dynamic filters, analytics grouping, `FOR UPDATE`) read more clearly as SQL.
- The repository layer owns all SQL. Every clause is a fixed string and only values are parameters. The sort column comes from a whitelist, and `LIKE` wildcards in search input are escaped.

**Layering.**
- `api/` handles HTTP (status codes, headers).
- `services/` holds business rules (redeem, wallet).
- `repositories/` holds SQL.
- `domain/` holds pure rules (coins, catalogue) shared by the API and the seed.

**Redeem correctness.**
- It runs as one transaction with `SELECT … FOR UPDATE` on the user row. Concurrent redeems serialise, and a test fires 10 at once at a balance that covers 2.
- The idempotency check happens *after* taking the lock, so two identical retries can't both pass.
- `CHECK (coin_balance >= 0)` is the last line of defence.

**Status codes.**
- 404 for an unknown or inactive reward.
- 409 Conflict for insufficient coins: the request is valid, but the current state doesn't allow it. The response includes `balance`, `cost` and `shortfall`.
- 422 for malformed input.
- 201 when a redemption is created, 200 for an idempotent replay.

**Money is `numeric(12,2)` and travels as decimal strings in JSON.** Nothing is lost through float rounding. The frontend converts only for display and chart scales.

**Offset pagination.** It's fine at 10k rows and supports "page N of M". At millions of rows I'd switch to keyset pagination on the existing `(user_id, occurred_at DESC, id DESC)` index.

## Database

- **Normalised schema:** `users`, `categories`, `merchants`, `transactions`, `rewards`, `redemptions`, `coin_ledger`. Categories and merchants are lookup tables, so filters compare small integers and renaming one is a single-row update.
- **The ledger plus a cached balance.**
  - `coin_ledger` is append-only, with one row per earn (linked to the transaction) or redeem (linked to the redemption). `CHECK` constraints enforce each row's shape.
  - `users.coin_balance` is the running total, updated in the same transaction, so reading the balance is O(1). Tests assert balance == SUM(ledger).
- **Indexes:**
  - `(user_id, occurred_at DESC, id DESC)` and `(user_id, amount DESC, id DESC)` match the two sort orders. The `id` tie-breaker keeps pagination stable.
  - A `pg_trgm` GIN index on merchant names speeds up substring search.
- **The seed** uses `COPY` for the bulk load (~0.6 s for 10k rows), runs everything in one transaction, and finishes with `ANALYZE`.
