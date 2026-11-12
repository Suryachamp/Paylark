"use client";

import Link from "next/link";
import { use } from "react";
import { browser } from "react-dom";
import { useIsMutating } from "@tanstack/react-query";
import styles from "./CoinBalance.module.css";
import { Coin } from "@/components/ui/Icons";
import { cx } from "@/lib/cx";
import { formatCount } from "@/lib/format";
import { useWallet } from "./queries";

/**
 * Always-visible balance in the app header. Rendered in the browser only: the
 * balance lives in the client query cache, and server HTML would otherwise
 * disagree with it during hydration.
 */
export function CoinBalance() {
  use(browser("The coin balance is read from the client-side query cache."));
  const { data, isPending, isError } = useWallet();
  const redeeming = useIsMutating({ mutationKey: ["redeem"] }) > 0;

  return (
    <Link href="/rewards" className={cx(styles.pill, redeeming && styles.pending)} aria-live="polite">
      <Coin size={18} />
      <span className={cx("num", styles.amount)}>
        {isPending ? "…" : isError ? "—" : formatCount(data.balance)}
      </span>
      <span className={styles.label}>coins</span>
    </Link>
  );
}

export function CoinBalanceFallback() {
  return (
    <span className={styles.pill} aria-hidden>
      <Coin size={18} />
      <span className={cx("num", styles.amount)}>…</span>
    </span>
  );
}
