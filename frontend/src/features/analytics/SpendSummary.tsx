"use client";

import styles from "./SpendSummary.module.css";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatCount, formatINR } from "@/lib/format";
import type { TableStateApi } from "@/features/transactions/filters";
import { useSpendByCategory } from "./queries";

/**
 * Headline numbers for the current view. Reuses the category query (already
 * fetched for the breakdown) and applies the category selection locally, so it
 * costs no extra request.
 */
export function SpendSummary({ table }: { table: TableStateApi }) {
  const { state } = table;
  const { data, isPending } = useSpendByCategory(state);
  const rows = data?.filter((d) => state.categories.length === 0 || state.categories.includes(d.category)) ?? [];
  const total = rows.reduce((s, d) => s + Number(d.total), 0);
  const count = rows.reduce((s, d) => s + d.count, 0);
  const top = rows[0];

  const stats = [
    { label: "Total spend", value: formatINR(total, { whole: true }) },
    { label: "Successful payments", value: formatCount(count) },
    { label: "Average payment", value: count ? formatINR(total / count, { whole: true }) : "—" },
    { label: "Top category", value: top ? top.category : "—" },
  ];

  return (
    <dl className={styles.grid}>
      {stats.map((s) => (
        <div key={s.label} className={styles.stat}>
          <dt className={styles.label}>{s.label}</dt>
          <dd className={`num ${styles.value}`}>{isPending ? <Skeleton width="70%" height={24} /> : s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
