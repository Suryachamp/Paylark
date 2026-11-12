"use client";

import { Bar, BarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis, type BarShapeProps } from "recharts";
import styles from "./MonthlyTrend.module.css";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { cx } from "@/lib/cx";
import { formatCount, formatINR, formatINRCompact, formatMonthLong, formatMonthShort, monthRange } from "@/lib/format";
import type { MonthlySpend } from "@/lib/types";
import type { TableStateApi } from "@/features/transactions/filters";
import { useSpendByMonth } from "./queries";
import { ChartLoading, ChartMessage } from "./ChartState";

type Point = MonthlySpend & { value: number };

export function MonthlyTrend({ table }: { table: TableStateApi }) {
  const { state, setFilters } = table;
  const { data, isPending, isError, error, refetch, isFetching } = useSpendByMonth(state);
  const points: Point[] = (data ?? []).map((d) => ({ ...d, value: Number(d.total) }));

  // A month is "selected" when it's exactly the active date range.
  const selectedMonth = points.find((p) => {
    const r = monthRange(p.month);
    return r.from === state.from && r.to === state.to;
  })?.month;
  const hasRange = !!(state.from || state.to);
  const inRange = (ym: string) => {
    const r = monthRange(ym);
    return (!state.from || r.to >= state.from) && (!state.to || r.from <= state.to);
  };

  function selectMonth(ym: string | null) {
    if (!ym || ym === selectedMonth) setFilters({ from: "", to: "" });
    else setFilters(monthRange(ym));
  }

  return (
    <Card aria-labelledby="trend-title">
      <CardHeader
        titleId="trend-title"
        title="Monthly trend"
        subtitle="Successful spend per month. Click a bar to filter."
        actions={
          points.length > 0 && (
            <label>
              <span className="visually-hidden">Filter by month</span>
              <select
                className={styles.select}
                value={selectedMonth ?? (hasRange ? "custom" : "")}
                onChange={(e) => selectMonth(e.target.value || null)}
              >
                <option value="">All months</option>
                {hasRange && !selectedMonth && (
                  <option value="custom" disabled>
                    Custom range
                  </option>
                )}
                {points.map((p) => (
                  <option key={p.month} value={p.month}>
                    {formatMonthLong(p.month)}
                  </option>
                ))}
              </select>
            </label>
          )
        }
      />
      <CardBody className={cx(isFetching && !isPending && styles.refreshing)}>
        {isPending ? (
          <ChartLoading rows={6} />
        ) : isError ? (
          <ChartMessage title="Couldn't load the trend" text={error.message} onRetry={() => refetch()} />
        ) : points.length === 0 ? (
          <ChartMessage title="No spend to show" text="No successful payments match these filters." />
        ) : (
          <div className={styles.chart}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatMonthShort}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--color-text-subtle)", fontSize: 11 }}
                  interval="preserveStartEnd"
                  minTickGap={8}
                />
                <YAxis
                  tickFormatter={(v: number) => formatINRCompact(v)}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tick={{ fill: "var(--color-text-subtle)", fontSize: 11 }}
                />
                <Tooltip cursor={{ fill: "var(--color-surface-2)" }} content={<TrendTooltip />} />
                <Bar
                  dataKey="value"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  isAnimationActive={false}
                  onClick={(bar) => selectMonth((bar.payload as Point).month)}
                  shape={(props: BarShapeProps) => {
                    const month = (props.payload as Point).month;
                    const fill = !hasRange || inRange(month) ? "var(--chart-bar-active)" : "var(--chart-bar-muted)";
                    return <Rectangle {...props} fill={fill} />;
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ payload: Point }>;
}

function TrendTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipTitle}>{formatMonthLong(p.month)}</p>
      <p className="num">{formatINR(p.value, { whole: true })}</p>
      <p className={styles.tooltipMuted}>{formatCount(p.count)} payments</p>
    </div>
  );
}
