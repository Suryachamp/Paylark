// Mirrors backend/app/schemas.py. Money arrives as a decimal string so no
// precision is lost in transit; convert only at the edge for display/charts.

export type PaymentStatus = "success" | "pending" | "failed" | "refunded";
export const PAYMENT_STATUSES: PaymentStatus[] = ["success", "pending", "failed", "refunded"];

export interface Transaction {
  id: string;
  merchant: string;
  category: string;
  amount: string;
  currency: string;
  status: PaymentStatus;
  payment_method: string;
  card_issuer: string | null;
  card_last4: string | null;
  reference: string | null;
  description: string | null;
  failure_reason: string | null;
  occurred_at: string;
  coins_earned: number;
}

export interface TransactionPage {
  items: Transaction[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface Facets {
  categories: string[];
  statuses: PaymentStatus[];
  amount_min: string;
  amount_max: string;
  date_min: string;
  date_max: string;
  total: number;
}

export interface CategorySpend {
  category: string;
  total: string;
  count: number;
}

export interface MonthlySpend {
  month: string; // YYYY-MM
  total: string;
  count: number;
}

export interface Reward {
  id: string;
  name: string;
  description: string;
  kind: "voucher" | "cashback" | "perk";
  cost_coins: number;
  value_inr: string;
}

export interface Wallet {
  balance: number;
  lifetime_earned: number;
  lifetime_redeemed: number;
}

export interface Redemption {
  id: string;
  reward_id: string;
  reward_name: string;
  cost_coins: number;
  code: string;
  created_at: string;
}

export interface RedeemResponse {
  redemption: Redemption;
  balance: number;
}
