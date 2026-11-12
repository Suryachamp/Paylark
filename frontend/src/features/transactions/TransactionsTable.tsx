"use client";

import { useMemo } from "react";
import styles from "./TransactionsTable.module.css";
import { DataTable, type Column } from "@/components/table/DataTable";
import { Pagination } from "@/components/table/Pagination";
import { Button } from "@/components/ui/Button";
import { cx } from "@/lib/cx";
import { formatDate, formatINR, formatTime, STATUS_LABEL } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { activeFilterCount, PAGE_SIZES, type SortKey, type TableStateApi } from "./filters";
import { MerchantAvatar } from "./MerchantAvatar";
import { StatusBadge } from "./StatusBadge";
import { useTransactions } from "./queries";

export function TransactionsTable({ table }: { table: TableStateApi }) {
  const { state, setSort, setPage, setPageSize, openTransaction, resetFilters } = table;
  const query = useTransactions(state);
  const page = query.data;
  const hasFilters = activeFilterCount(state) > 0 || !!state.q;

  const columns = useMemo<Column<Transaction>[]>(
    () => [
      {
        key: "merchant",
        header: "Merchant",
        cell: (t) => (
          <div className={styles.merchant}>
            <MerchantAvatar name={t.merchant} />
            <div className={styles.merchantText}>
              <span className={styles.merchantName}>{t.merchant}</span>
              {/* On phones the category/date/status columns are hidden; surface them here. */}
              <span className={styles.secondary}>
                {t.category} · {formatDate(t.occurred_at)}
                {t.status !== "success" && (
                  <span className={cx(styles.inlineStatus, styles[t.status])}> · {STATUS_LABEL[t.status]}</span>
                )}
              </span>
            </div>
          </div>
        ),
      },
      { key: "category", header: "Category", priority: "md", width: "150px", cell: (t) => <span className={styles.muted}>{t.category}</span> },
      {
        key: "date",
        header: "Date",
        sortable: true,
        priority: "md",
        width: "130px",
        cell: (t) => (
          <div className={styles.date}>
            <span>{formatDate(t.occurred_at)}</span>
            <span className={styles.time}>{formatTime(t.occurred_at)}</span>
          </div>
        ),
      },
      { key: "status", header: "Status", priority: "md", width: "130px", cell: (t) => <StatusBadge status={t.status} /> },
      { key: "method", header: "Method", priority: "lg", width: "130px", cell: (t) => <span className={styles.muted}>{t.payment_method}</span> },
      {
        key: "amount",
        header: "Amount",
        sortable: true,
        align: "right",
        width: "128px",
        cell: (t) => (
          <span className={cx("num", styles.amount, (t.status === "failed" || t.status === "refunded") && styles.struck)}>
            {formatINR(t.amount)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <DataTable
        caption="Transactions"
        columns={columns}
        rows={page?.items ?? []}
        getRowId={(t) => t.id}
        getRowLabel={(t) => `${t.merchant}, ${formatINR(t.amount)}, ${formatDate(t.occurred_at)}, ${STATUS_LABEL[t.status]}. Open details`}
        sort={{ key: state.sort, order: state.order }}
        onSortChange={(key) => setSort(key as SortKey)}
        onRowClick={(t) => openTransaction(t.id)}
        activeRowId={state.txn}
        loading={query.isPending}
        refreshing={query.isFetching && !query.isPending}
        skeletonRows={Math.min(state.size, 12)}
        error={query.isError && !page ? { message: query.error.message, onRetry: () => query.refetch() } : null}
        empty={
          <>
            <p className={styles.emptyTitle}>No transactions match</p>
            <p className={styles.emptyText}>
              {hasFilters ? "Try widening the date range or removing a filter." : "There are no transactions yet."}
            </p>
            {hasFilters && (
              <Button size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            )}
          </>
        }
      />
      {page && page.total > 0 && (
        <Pagination
          page={page.page}
          pageSize={page.page_size}
          total={page.total}
          totalPages={page.total_pages}
          pageSizeOptions={PAGE_SIZES}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      {/* A failed refetch keeps old rows visible; say so rather than silently showing stale data. */}
      {query.isError && page && (
        <p className={styles.staleWarning} role="alert">
          Couldn&apos;t refresh: {query.error.message}{" "}
          <button type="button" onClick={() => query.refetch()}>
            Retry
          </button>
        </p>
      )}
    </>
  );
}

export function useTransactionFromPage(table: TableStateApi): Transaction | undefined {
  const { data } = useTransactions(table.state);
  return data?.items.find((t) => t.id === table.state.txn);
}
