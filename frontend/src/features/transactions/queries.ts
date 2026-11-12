"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import type { Transaction } from "@/lib/types";
import { toApiParams, type TableState } from "./filters";

export function useTransactions(state: TableState) {
  const params = toApiParams(state);
  params.set("sort", state.sort);
  params.set("order", state.order);
  params.set("page", String(state.page));
  params.set("page_size", String(state.size));
  const key = params.toString();

  return useQuery({
    queryKey: queryKeys.transactions(key),
    queryFn: ({ signal }) => api.transactions(params, signal),
    // Keep the current page on screen while the next one loads: no flash of
    // skeletons on every keystroke or page change.
    placeholderData: keepPreviousData,
  });
}

export function useTransaction(id: string | null, fromList?: Transaction) {
  return useQuery({
    queryKey: queryKeys.transaction(id ?? ""),
    queryFn: ({ signal }) => api.transaction(id!, signal),
    enabled: !!id,
    // Opening from the table is instant; a deep link fetches it.
    initialData: fromList && fromList.id === id ? fromList : undefined,
  });
}

export function useFacets() {
  return useQuery({ queryKey: queryKeys.facets, queryFn: api.facets, staleTime: Infinity });
}
