import { MAX_SEATS_PER_BOOKING } from "./pricing";
import type { Seat } from "./types";

export const SEAT_CATEGORY_LABELS: Record<string, string> = {
  lower_berth: "Lower berth",
  upper_berth: "Upper berth",
  seater: "Seat",
  front: "Front row",
  prime: "Prime",
  recliner: "Recliner",
};

export function seatCategoryLabel(category: string): string {
  return SEAT_CATEGORY_LABELS[category] ?? category;
}

/** "Seat L4" or "Seats L4, L6". */
export function seatsLabel(seatNos: readonly string[]): string {
  return `${seatNos.length === 1 ? "Seat" : "Seats"} ${seatNos.join(", ")}`;
}

export function canPickSeat(seat: Seat): boolean {
  return seat.status === "available" || seat.status === "yours";
}

/** Adds or removes a seat. Returns null when the limit is already reached. */
export function toggleSeat(selected: readonly string[], seatNo: string): string[] | null {
  if (selected.includes(seatNo)) return selected.filter((s) => s !== seatNo);
  if (selected.length >= MAX_SEATS_PER_BOOKING) return null;
  return [...selected, seatNo];
}

export function selectedTotal(seats: readonly Seat[], selected: readonly string[]): number {
  return seats
    .filter((seat) => selected.includes(seat.seatNo))
    .reduce((sum, seat) => sum + seat.priceInr, 0);
}

export type Direction = "up" | "down" | "left" | "right";

/** The nearest seat in a direction, used for arrow-key movement in the seat map. */
export function neighbourSeat(seats: readonly Seat[], from: Seat, direction: Direction): Seat | null {
  const isVertical = direction === "up" || direction === "down";
  const sign = direction === "down" || direction === "right" ? 1 : -1;
  const candidates = seats
    .filter((s) => s.deck === from.deck)
    .map((seat) => {
      const ahead = (isVertical ? seat.row - from.row : seat.col - from.col) * sign;
      const aside = Math.abs(isVertical ? seat.col - from.col : seat.row - from.row);
      return { seat, ahead, aside };
    })
    .filter(({ ahead, aside }) => ahead > 0 && (isVertical || aside === 0))
    .sort((a, b) => a.ahead - b.ahead || a.aside - b.aside);
  return candidates[0]?.seat ?? null;
}
