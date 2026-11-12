"use client";

import styles from "./Dashboard.module.css";
import { Card, CardHeader } from "@/components/ui/Card";
import { CategoryBreakdown } from "@/features/analytics/CategoryBreakdown";
import { MonthlyTrend } from "@/features/analytics/MonthlyTrend";
import { SpendSummary } from "@/features/analytics/SpendSummary";
import { useTableState } from "@/features/transactions/filters";
import { FilterBar } from "@/features/transactions/FilterBar";
import { useFacets } from "@/features/transactions/queries";
import { TransactionDrawer } from "@/features/transactions/TransactionDrawer";
import { TransactionsTable, useTransactionFromPage } from "@/features/transactions/TransactionsTable";
import { formatCount, formatDate } from "@/lib/format";

export function Dashboard() {
  const table = useTableState();
  const facets = useFacets();
  const openRow = useTransactionFromPage(table);

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <h1 className={styles.title}>Spending</h1>
        {facets.data && (
          <p className={styles.subtitle}>
            {formatCount(facets.data.total)} payments from {formatDate(facets.data.date_min)} to {formatDate(facets.data.date_max)}
          </p>
        )}
      </div>

      <SpendSummary table={table} />

      <div className={styles.charts}>
        <CategoryBreakdown table={table} />
        <MonthlyTrend table={table} />
      </div>

      <Card aria-labelledby="txn-title">
        <CardHeader titleId="txn-title" title="Transactions" />
        <FilterBar table={table} facets={facets.data} />
        <TransactionsTable table={table} />
      </Card>

      <TransactionDrawer table={table} fromList={openRow} />
    </div>
  );
}
