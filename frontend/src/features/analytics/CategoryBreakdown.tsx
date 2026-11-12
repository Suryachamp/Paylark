"use client";

import styles from "./CategoryBreakdown.module.css";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { cx } from "@/lib/cx";
import { formatCount, formatINR } from "@/lib/format";
import type { TableStateApi } from "@/features/transactions/filters";
import { useSpendByCategory } from "./queries";
import { ChartLoading, ChartMessage } from "./ChartState";

/**
 * Horizontal bars built from plain HTML buttons rather than an SVG chart: every
 * bar is a real, focusable toggle with a readable label, and long category
 * names never get clipped the way they would on a pie.
 */
export function CategoryBreakdown({ table }: { table: TableStateApi }) {
  const { state, toggleCategory, setFilters } = table;
  const { data, isPending, isError, error, refetch, isFetching } = useSpendByCategory(state);
  const selected = state.categories;
  const max = data?.reduce((m, d) => Math.max(m, Number(d.total)), 0) ?? 0;
  const grand = data?.reduce((s, d) => s + Number(d.total), 0) ?? 0;

  return (
    <Card aria-labelledby="cat-title">
      <CardHeader
        titleId="cat-title"
        title="Spend by category"
        subtitle="Successful payments. Click a category to filter."
        actions={
          selected.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setFilters({ categories: [] })}>
              Clear
            </Button>
          )
        }
      />
      <CardBody className={cx(isFetching && !isPending && styles.refreshing)}>
        {isPending ? (
          <ChartLoading rows={7} />
        ) : isError ? (
          <ChartMessage title="Couldn't load categories" text={error.message} onRetry={() => refetch()} />
        ) : data.length === 0 ? (
          <ChartMessage title="No spend to show" text="No successful payments match these filters." />
        ) : (
          <ul className={styles.list}>
            {data.map((d) => {
              const total = Number(d.total);
              const isSelected = selected.includes(d.category);
              const share = grand > 0 ? Math.round((total / grand) * 100) : 0;
              return (
                <li key={d.category}>
                  <button
                    type="button"
                    className={cx(styles.row, selected.length > 0 && !isSelected && styles.dim)}
                    aria-pressed={isSelected}
                    onClick={() => toggleCategory(d.category)}
                    title={`${formatCount(d.count)} payments`}
                  >
                    <span className={styles.label}>
                      <span className={styles.name}>{d.category}</span>
                      <span className={cx("num", styles.value)}>
                        {formatINR(total, { whole: true })}
                        <span className={styles.share}>{share}%</span>
                      </span>
                    </span>
                    <span className={styles.track} aria-hidden>
                      <span className={styles.bar} style={{ width: `${max > 0 ? Math.max(1.5, (total / max) * 100) : 0}%` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
