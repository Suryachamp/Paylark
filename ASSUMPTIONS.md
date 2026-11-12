# Assumptions

These are product calls I made where the brief was open.

## Data

- **The dataset is a stand-in.** The `transactions.json` from the email wasn't available while I built this, so `backend/scripts/generate_transactions.py` generates ~10k rows with a plausible shape: `id, timestamp, merchant, category, amount, currency, status, payment_method, card{issuer,last4}, reference, description, failure_reason`. The seed accepts `timestamp` or `date`, and either a top-level array or `{"transactions": [...]}`. Other field names would need a small mapping change.
- **I assumed the raw data is dirty and handle it in the seed:**
  - Exact duplicate rows are dropped. If two rows share an id but differ, the first is kept and the conflict is reported.
  - Rows with zero or negative amounts are rejected, on the assumption that they are mis-exported reversals. Refunds are a status, not a negative amount.
  - Amounts given as strings are parsed.
  - Category case and whitespace variants are merged into their most common spelling.
  - Missing merchant names become "Unknown merchant".
  - Timestamps without an offset are taken as IST.
  - Unknown statuses are rejected. Common aliases are mapped, e.g. `completed` → `success`.
- **All dates are IST.** Date filters, the monthly buckets and the times shown in the UI all use Asia/Kolkata, whatever the viewer's timezone. For an Indian card product, "March" should mean the user's March.

## Spending

- **"Spend" means successful payments only.** Pending, failed and refunded money didn't actually leave the account, so the charts and headline numbers exclude it. The table still shows every status, and failed or refunded amounts appear struck through.
- If you filter the table to `Failed` only, the charts are correctly empty, because there is no spend.

## Rewards

- **1 coin per full ₹100** of a *successful* payment (floor, so ₹199 earns 1 coin), **capped at 200 coins per transaction** (₹20,000). The brief says "capped" but gives no number. 200 keeps large bill payments from dominating the balance while still rewarding them.
- Pending, failed and refunded payments earn nothing. A refund that happens later would claw coins back. That isn't modelled because the data has no refund events linked to the original payment.
- Coins are credited at seed time from the historical data, with one ledger row per earning payment.
- **A coin is worth about ₹1** when redeemed. The catalogue has six rewards from 250 to 300,000 coins. The top one is deliberately out of reach of the seeded balance, so the "not enough coins" state is real and visible.
- Redeeming produces a voucher code on the spot. In a real system that would be an async call to a partner.
- Rewards can be deactivated (`active = false`). Redeeming an inactive reward is treated as not found (404).

## Users

- **Single user, no auth.** Every request acts as the demo user, but everything is keyed by `user_id`, so adding auth later wouldn't need schema changes.

## UI

- The transaction detail opens in a **drawer**: a right-hand panel on desktop and a bottom sheet on phones. That keeps the table visible behind it for context.
- A **"Simulate a failed redeem"** toggle sits on the Rewards page so reviewers can watch the optimistic update roll back. It sends a header that the API honours only when `ENABLE_FAULT_INJECTION=true`.
