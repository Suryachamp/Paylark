"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { PAYMENT_STATUSES, type PaymentStatus } from "@/lib/types";

/**
 * The URL is the single source of truth for what the dashboard is showing.
 * Filters, sort, page and the open transaction are all query params, so a view
 * survives a refresh, can be shared as a link, and the back button works.
 */
export interface TransactionFilters {
  q: string;
  categories: string[];
  statuses: PaymentStatus[];
  from: string; // YYYY-MM-DD or ""
  to: string;
  min: string; // amount, kept as typed
  max: string;
}

export type SortKey = "date" | "amount";
export type SortOrder = "asc" | "desc";

export interface TableState extends TransactionFilters {
  sort: SortKey;
  order: SortOrder;
  page: number;
  size: number;
  txn: string | null;
}

export const PAGE_SIZES = [25, 50, 100];
const DEFAULT_SIZE = 25;

const EMPTY_FILTERS: TransactionFilters = { q: "", categories: [], statuses: [], from: "", to: "", min: "", max: "" };

const isDate = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isAmount = (v: string | null): v is string => !!v && /^\d+(\.\d{1,2})?$/.test(v);

export function parseState(sp: URLSearchParams): TableState {
  const size = Number(sp.get("size"));
  const page = Number(sp.get("page"));
  return {
    q: sp.get("q") ?? "",
    categories: sp.getAll("category"),
    statuses: sp.getAll("status").filter((s): s is PaymentStatus => PAYMENT_STATUSES.includes(s as PaymentStatus)),
    from: isDate(sp.get("from")) ? sp.get("from")! : "",
    to: isDate(sp.get("to")) ? sp.get("to")! : "",
    min: isAmount(sp.get("min")) ? sp.get("min")! : "",
    max: isAmount(sp.get("max")) ? sp.get("max")! : "",
    sort: sp.get("sort") === "amount" ? "amount" : "date",
    order: sp.get("order") === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    size: PAGE_SIZES.includes(size) ? size : DEFAULT_SIZE,
    txn: sp.get("txn"),
  };
}

function toSearchParams(s: TableState): URLSearchParams {
  const p = new URLSearchParams();
  if (s.q.trim()) p.set("q", s.q.trim());
  s.categories.forEach((c) => p.append("category", c));
  s.statuses.forEach((st) => p.append("status", st));
  if (s.from) p.set("from", s.from);
  if (s.to) p.set("to", s.to);
  if (s.min) p.set("min", s.min);
  if (s.max) p.set("max", s.max);
  if (s.sort !== "date") p.set("sort", s.sort);
  if (s.order !== "desc") p.set("order", s.order);
  if (s.page !== 1) p.set("page", String(s.page));
  if (s.size !== DEFAULT_SIZE) p.set("size", String(s.size));
  if (s.txn) p.set("txn", s.txn);
  return p;
}

type FilterKey = "q" | "categories" | "statuses" | "dates" | "amounts";

/**
 * Params for the API. `omit` lets a chart ignore the filter it controls
 * (cross-filtering convention): the category chart keeps showing every
 * category so you can see what you'd be switching to, with the selection
 * highlighted instead of everything else disappearing.
 */
export function toApiParams(f: TransactionFilters, omit: FilterKey[] = []): URLSearchParams {
  const p = new URLSearchParams();
  if (!omit.includes("q") && f.q.trim()) p.set("q", f.q.trim());
  if (!omit.includes("categories")) f.categories.forEach((c) => p.append("category", c));
  if (!omit.includes("statuses")) f.statuses.forEach((s) => p.append("status", s));
  if (!omit.includes("dates")) {
    if (f.from) p.set("date_from", f.from);
    if (f.to) p.set("date_to", f.to);
  }
  if (!omit.includes("amounts")) {
    if (f.min) p.set("amount_min", f.min);
    if (f.max) p.set("amount_max", f.max);
  }
  p.sort(); // stable query keys regardless of the order filters were applied
  return p;
}

export function activeFilterCount(f: TransactionFilters): number {
  return (
    f.categories.length +
    f.statuses.length +
    (f.from || f.to ? 1 : 0) +
    (f.min || f.max ? 1 : 0)
  );
}

export function useTableState() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(() => parseState(new URLSearchParams(searchParams.toString())), [searchParams]);

  const commit = useCallback(
    (next: TableState, mode: "push" | "replace" = "replace") => {
      const qs = toSearchParams(next).toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      if (mode === "push") router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [pathname, router],
  );

  /** Any filter change sends you back to page 1. */
  const setFilters = useCallback(
    (patch: Partial<TransactionFilters>) => commit({ ...state, ...patch, page: 1 }),
    [commit, state],
  );

  const toggleCategory = useCallback(
    (category: string) =>
      setFilters({
        categories: state.categories.includes(category)
          ? state.categories.filter((c) => c !== category)
          : [...state.categories, category],
      }),
    [setFilters, state.categories],
  );

  const toggleStatus = useCallback(
    (status: PaymentStatus) =>
      setFilters({
        statuses: state.statuses.includes(status)
          ? state.statuses.filter((s) => s !== status)
          : [...state.statuses, status],
      }),
    [setFilters, state.statuses],
  );

  const setSort = useCallback(
    (key: SortKey) => {
      // Clicking the active column flips direction; a new column starts high-to-low.
      const order: SortOrder = state.sort === key ? (state.order === "desc" ? "asc" : "desc") : "desc";
      commit({ ...state, sort: key, order, page: 1 });
    },
    [commit, state],
  );

  return {
    state,
    filters: state as TransactionFilters,
    setFilters,
    toggleCategory,
    toggleStatus,
    setSort,
    setSortExplicit: useCallback(
      (sort: SortKey, order: SortOrder) => commit({ ...state, sort, order, page: 1 }),
      [commit, state],
    ),
    setPage: useCallback((page: number) => commit({ ...state, page }), [commit, state]),
    setPageSize: useCallback((size: number) => commit({ ...state, size, page: 1 }), [commit, state]),
    resetFilters: useCallback(() => commit({ ...state, ...EMPTY_FILTERS, page: 1 }), [commit, state]),
    // Opening a transaction pushes history so Back closes the drawer.
    openTransaction: useCallback((id: string) => commit({ ...state, txn: id }, "push"), [commit, state]),
    closeTransaction: useCallback(() => commit({ ...state, txn: null }), [commit, state]),
    /** From the drawer: close it and show every payment to that merchant. */
    showMerchant: useCallback(
      (merchant: string) => commit({ ...state, ...EMPTY_FILTERS, q: merchant, page: 1, txn: null }),
      [commit, state],
    ),
  };
}

export type TableStateApi = ReturnType<typeof useTableState>;
