"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { toApiParams, type TransactionFilters } from "@/features/transactions/filters";

// Two-way cross-filtering: each chart applies every table filter *except* the
// one it controls, so clicking a bar narrows the table while the chart still
// shows the alternatives.

export function useSpendByCategory(filters: TransactionFilters) {
  const params = toApiParams(filters, ["categories"]);
  return useQuery({
    queryKey: queryKeys.spendByCategory(params.toString()),
    queryFn: ({ signal }) => api.spendByCategory(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useSpendByMonth(filters: TransactionFilters) {
  const params = toApiParams(filters, ["dates"]);
  return useQuery({
    queryKey: queryKeys.spendByMonth(params.toString()),
    queryFn: ({ signal }) => api.spendByMonth(params, signal),
    placeholderData: keepPreviousData,
  });
}
