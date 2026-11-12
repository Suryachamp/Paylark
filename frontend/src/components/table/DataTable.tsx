"use client";

import type { KeyboardEvent, ReactNode } from "react";
import styles from "./DataTable.module.css";
import { cx } from "@/lib/cx";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import { IconAlert, IconArrowDown, IconArrowUp, IconInbox, IconSort } from "@/components/ui/Icons";

export type SortOrder = "asc" | "desc";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  /** CSS width, e.g. "120px" or "20%". */
  width?: string;
  sortable?: boolean;
  /**
   * Responsive priority. "always" columns show at every width; "md" from
   * 640px; "lg" from 960px. Hidden data should be surfaced elsewhere (e.g. a
   * secondary line in an "always" cell) so nothing is lost on phones.
   */
  priority?: "always" | "md" | "lg";
}

interface DataTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  getRowLabel?: (row: T) => string;
  sort?: { key: string; order: SortOrder };
  onSortChange?: (key: string) => void;
  onRowClick?: (row: T) => void;
  activeRowId?: string | null;
  /** First load: no rows yet. */
  loading?: boolean;
  /** Background refetch with stale rows still on screen. */
  refreshing?: boolean;
  error?: { message: string; onRetry?: () => void } | null;
  empty?: ReactNode;
  skeletonRows?: number;
  /** Max height of the scroll area; the header sticks within it. */
  maxHeight?: string;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowId,
  getRowLabel,
  sort,
  onSortChange,
  onRowClick,
  activeRowId,
  loading,
  refreshing,
  error,
  empty,
  skeletonRows = 10,
  maxHeight = "min(640px, 70dvh)",
}: DataTableProps<T>) {
  const colClass = (c: Column<T>) =>
    cx(c.align === "right" && styles.right, c.priority === "md" && styles.md, c.priority === "lg" && styles.lg);

  function onRowKeyDown(e: KeyboardEvent<HTMLTableRowElement>, row: T) {
    if (!onRowClick) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onRowClick(row);
    }
  }

  let bodyState: ReactNode = null;
  if (error) {
    bodyState = (
      <div className={styles.state} role="alert">
        <span className={cx(styles.stateIcon, styles.stateIconError)}>
          <IconAlert width={20} height={20} />
        </span>
        <p className={styles.stateTitle}>Couldn&apos;t load transactions</p>
        <p className={styles.stateText}>{error.message}</p>
        {error.onRetry && (
          <Button size="sm" onClick={error.onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  } else if (!loading && rows.length === 0) {
    bodyState = (
      <div className={styles.state}>
        <span className={styles.stateIcon}>
          <IconInbox width={20} height={20} />
        </span>
        {empty ?? <p className={styles.stateTitle}>Nothing here yet</p>}
      </div>
    );
  }

  return (
    <div className={styles.wrap} aria-busy={loading || refreshing || undefined}>
      <div className={cx(styles.progress, refreshing && styles.progressActive)} aria-hidden />
      <div className={styles.scroll} style={{ maxHeight }} tabIndex={-1}>
        <table className={styles.table}>
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const ariaSort = active ? (sort.order === "asc" ? "ascending" : "descending") : c.sortable ? "none" : undefined;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    className={colClass(c)}
                    style={c.width ? { width: c.width } : undefined}
                    aria-sort={ariaSort}
                  >
                    {c.sortable && onSortChange ? (
                      <button
                        type="button"
                        className={cx(styles.sortButton, active && styles.sortActive)}
                        onClick={() => onSortChange(c.key)}
                      >
                        {c.header}
                        <span className={styles.sortIcon}>
                          {active ? sort.order === "asc" ? <IconArrowUp /> : <IconArrowDown /> : <IconSort />}
                        </span>
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className={cx(refreshing && styles.dimmed)}>
            {loading && rows.length === 0
              ? Array.from({ length: skeletonRows }, (_, i) => (
                  <tr key={`sk-${i}`} className={styles.skeletonRow}>
                    {columns.map((c, ci) => (
                      <td key={c.key} className={colClass(c)}>
                        <Skeleton width={ci === 0 ? "70%" : c.align === "right" ? "60%" : "50%"} height={12} />
                      </td>
                    ))}
                  </tr>
                ))
              : !error &&
                rows.map((row) => {
                  const id = getRowId(row);
                  return (
                    <tr
                      key={id}
                      className={cx(onRowClick && styles.clickable, activeRowId === id && styles.activeRow)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      onKeyDown={onRowClick ? (e) => onRowKeyDown(e, row) : undefined}
                      tabIndex={onRowClick ? 0 : undefined}
                      aria-label={getRowLabel?.(row)}
                    >
                      {columns.map((c) => (
                        <td key={c.key} className={colClass(c)}>
                          {c.cell(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
          </tbody>
        </table>
        {bodyState}
      </div>
    </div>
  );
}
