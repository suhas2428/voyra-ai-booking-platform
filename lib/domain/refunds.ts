import type { BookingKind } from "./types";

export interface RefundQuote {
  refundInr: number;
  percent: number;
  reason: string;
}

/** The demo refund policy, shown to the user before they cancel. */
export function quoteRefund(
  kind: BookingKind, totalInr: number, startsAt: Date, now: Date,
): RefundQuote {
  const hoursLeft = (startsAt.getTime() - now.getTime()) / 3_600_000;
  const quote = (percent: number, reason: string): RefundQuote => ({
    percent, reason, refundInr: Math.floor((totalInr * percent) / 100),
  });

  if (kind === "ride") return quote(100, "Demo rides are free to cancel before pickup.");
  if (hoursLeft >= 24) return quote(90, "More than 24 hours before the start: 90% back.");
  if (hoursLeft >= 4) return quote(60, "Between 4 and 24 hours before the start: 60% back.");
  return quote(25, "Less than 4 hours before the start: 25% back.");
}
