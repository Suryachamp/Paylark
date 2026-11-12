import type {
  CategorySpend,
  Facets,
  MonthlySpend,
  RedeemResponse,
  Redemption,
  Reward,
  Transaction,
  TransactionPage,
  Wallet,
} from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** Error shape the backend always returns: {"error": {code, message, details?}}. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** 4xx means retrying the same request won't help. */
  get isClientError() {
    return this.status >= 400 && this.status < 500;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { Accept: "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError(0, "network_error", "Couldn't reach the server. Check your connection and try again.");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const err = body?.error;
    throw new ApiError(
      res.status,
      err?.code ?? "unknown_error",
      err?.message ?? `Request failed (${res.status})`,
      err?.details,
    );
  }
  return res.json() as Promise<T>;
}

export const api = {
  transactions: (params: URLSearchParams, signal?: AbortSignal) =>
    request<TransactionPage>(`/api/transactions?${params}`, { signal }),
  transaction: (id: string, signal?: AbortSignal) =>
    request<Transaction>(`/api/transactions/${encodeURIComponent(id)}`, { signal }),
  facets: () => request<Facets>("/api/transactions/facets"),
  spendByCategory: (params: URLSearchParams, signal?: AbortSignal) =>
    request<CategorySpend[]>(`/api/analytics/categories?${params}`, { signal }),
  spendByMonth: (params: URLSearchParams, signal?: AbortSignal) =>
    request<MonthlySpend[]>(`/api/analytics/monthly?${params}`, { signal }),
  wallet: () => request<Wallet>("/api/wallet"),
  rewards: () => request<Reward[]>("/api/rewards"),
  redemptions: () => request<Redemption[]>("/api/rewards/redemptions"),
  redeem: (rewardId: string, opts: { idempotencyKey: string; simulateFailure?: boolean }) =>
    request<RedeemResponse>("/api/rewards/redeem", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": opts.idempotencyKey,
        ...(opts.simulateFailure ? { "X-Simulate-Failure": "1" } : {}),
      },
      body: JSON.stringify({ reward_id: rewardId }),
    }),
};
