const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const inrWhole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});
const count = new Intl.NumberFormat("en-IN");
const TZ = "Asia/Kolkata"; // the dataset and server bucket by IST; keep the UI consistent
const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: TZ });
const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
const monthLongFmt = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

export const formatINR = (v: string | number, opts: { whole?: boolean } = {}) =>
  (opts.whole ? inrWhole : inr).format(Number(v));
export const formatINRCompact = (v: string | number) => inrCompact.format(Number(v));
export const formatCount = (v: number) => count.format(v);
export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;

/** "2026-03" -> "Mar 26" */
export const formatMonthShort = (ym: string) => monthFmt.format(new Date(`${ym}-01T00:00:00Z`));
/** "2026-03" -> "March 2026" */
export const formatMonthLong = (ym: string) => monthLongFmt.format(new Date(`${ym}-01T00:00:00Z`));

/** First and last calendar day of a "YYYY-MM" month, as YYYY-MM-DD. */
export function monthRange(ym: string): { from: string; to: string } {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, "0")}` };
}

export const STATUS_LABEL: Record<string, string> = {
  success: "Successful",
  pending: "Pending",
  failed: "Failed",
  refunded: "Refunded",
};
