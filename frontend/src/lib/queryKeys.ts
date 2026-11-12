// Central query keys so invalidation can't drift from the queries themselves.
export const queryKeys = {
  transactions: (params: string) => ["transactions", "list", params] as const,
  transaction: (id: string) => ["transactions", "detail", id] as const,
  facets: ["transactions", "facets"] as const,
  spendByCategory: (params: string) => ["analytics", "categories", params] as const,
  spendByMonth: (params: string) => ["analytics", "monthly", params] as const,
  wallet: ["wallet"] as const,
  rewards: ["rewards"] as const,
  redemptions: ["rewards", "redemptions"] as const,
};
