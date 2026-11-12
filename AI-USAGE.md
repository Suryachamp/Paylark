# AI usage

> **Draft by Claude.** Before submitting, rewrite this in your own words and add anything you changed yourself. The examples below actually happened while the project was built.

## Tools

- **Claude Code** (Claude Opus 5.5) did most of the work: scaffolding, the backend layers, schema and seed, frontend components and CSS, tests, and these docs. It also ran the app in headless Chrome to check the interactions and to take screenshots at 1440px and 360px.

## Where I used it

- Generating the placeholder dataset, including the deliberate data-quality problems.
- Backend: routes, services, repositories, the redeem transaction, and the tests.
- Frontend: tokens, primitives, the table, modal, charts and the redeem flow.
- First drafts of README, ASSUMPTIONS and DECISIONS.

## Output that was thrown away or fixed

1. **Hydration mismatch on the Rewards page.**
   - The first version server-rendered the rewards view with React Query.
   - The header's balance query sometimes finished before the rewards section hydrated, so the client's first render had data where the server HTML had a skeleton. React logged a hydration error.
   - Fix: render cache-driven components browser-only with `use(browser())` inside Suspense.
2. **Table column widths on `<col>` elements.**
   - The generated table hid low-priority columns by setting `display: none` on `<col>` elements, which browsers don't apply reliably.
   - Widths moved to the `<th>` cells, which `table-layout: fixed` reads directly.
3. **Recharts `<Cell>`.** The first chart coloured bars with `<Cell>`, which is deprecated in Recharts 3 and goes away in 4. It was replaced with the `shape` prop.
4. **Misleading error copy.**
   - The first redeem error said "no coins were used" for every failure. That isn't knowable after a dropped connection: the server may have committed.
   - The copy now depends on the error type, and the idempotency key is what actually makes retrying safe.
5. **Mobile layout from the first pass:**
   - The search box shrank to just its icon at 360px.
   - Amounts and the "Total spend" figure were truncated with ellipses.
   - The monthly chart card had a large empty area on desktop.

   All three were found by reviewing screenshots and fixed with layout changes.
6. **Dead code in the data generator.** A "festive season" branch only changed the day of the month, not the volume of transactions, so it did nothing useful. It was removed.
7. **A catalogue nobody could fail.** With the seeded balance (~221k coins), every reward was affordable, so the insufficient-balance UI could never appear. An aspirational 300,000-coin reward was added.
