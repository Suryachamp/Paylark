"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import type { Reward, Wallet } from "@/lib/types";

export function useWallet() {
  return useQuery({ queryKey: queryKeys.wallet, queryFn: api.wallet });
}

export function useRewards() {
  return useQuery({ queryKey: queryKeys.rewards, queryFn: api.rewards, staleTime: 5 * 60_000 });
}

export function useRedemptions() {
  return useQuery({ queryKey: queryKeys.redemptions, queryFn: api.redemptions });
}

interface RedeemVars {
  reward: Reward;
  /** One key per confirm dialog: a retry after a network error can't double-spend. */
  idempotencyKey: string;
  simulateFailure?: boolean;
}

/**
 * Optimistic redeem: the balance drops the moment the user confirms. If the
 * server rejects or the request fails, the snapshot taken before the change is
 * restored, then the wallet is refetched either way so the UI always ends up
 * agreeing with the server.
 */
export function useRedeem() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ["redeem"],
    mutationFn: ({ reward, idempotencyKey, simulateFailure }: RedeemVars) =>
      api.redeem(reward.id, { idempotencyKey, simulateFailure }),
    onMutate: async ({ reward }) => {
      await qc.cancelQueries({ queryKey: queryKeys.wallet }); // don't let an in-flight fetch overwrite us
      const previous = qc.getQueryData<Wallet>(queryKeys.wallet);
      if (previous) {
        qc.setQueryData<Wallet>(queryKeys.wallet, {
          ...previous,
          balance: previous.balance - reward.cost_coins,
          lifetime_redeemed: previous.lifetime_redeemed + reward.cost_coins,
        });
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(queryKeys.wallet, ctx.previous);
    },
    onSuccess: (res) => {
      // Trust the server's number over our arithmetic.
      qc.setQueryData<Wallet>(queryKeys.wallet, (w) => (w ? { ...w, balance: res.balance } : w));
      qc.invalidateQueries({ queryKey: queryKeys.redemptions });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.wallet }),
  });
}
