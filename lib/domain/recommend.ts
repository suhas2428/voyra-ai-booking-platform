import { canPickSeat } from "./seats";
import type { BusResult, Seat } from "./types";

/** Picks worth saying aloud. Used by the voice agent; the rules are the same for both of its brains. */
export type BusReason = "cheapest" | "top-rated" | "fastest" | "balanced";
export interface RecommendedBus { bus: BusResult; reason: BusReason }

export const isBerth = (seat: Seat) => seat.category.endsWith("_berth");

/** On a bus with both seats and sleepers, counts and prices only the type that was asked for. */
export function forSeatType(bus: BusResult, seats: readonly Seat[], seatType: "sleeper" | "seater"): BusResult {
  const fitting = seats.filter((seat) => canPickSeat(seat) && isBerth(seat) === (seatType === "sleeper"));
  const fromPriceInr = fitting.length > 0 ? Math.min(...fitting.map((seat) => seat.priceInr)) : bus.fromPriceInr;
  return { ...bus, seatsLeft: fitting.length, fromPriceInr };
}

/** Best first. Only buses with enough free seats count. */
export function recommendBuses(
  buses: readonly BusResult[], { seats, isCheapest }: { seats: number; isCheapest: boolean },
): RecommendedBus[] {
  const open = buses.filter((bus) => bus.seatsLeft >= seats);
  const cheapest = Math.min(...open.map((bus) => bus.fromPriceInr));
  const fastest = Math.min(...open.map((bus) => bus.durationMin));
  const topRating = Math.max(...open.map((bus) => bus.rating));

  // Lower is better. Price matters most, then rating, then time.
  const score = (bus: BusResult) => isCheapest
    ? bus.fromPriceInr
    : bus.fromPriceInr / cheapest + (topRating - bus.rating) * 0.5 + (bus.durationMin / fastest) * 0.5;
  const reasonFor = (bus: BusResult): BusReason => {
    if (bus.fromPriceInr === cheapest) return "cheapest";
    if (bus.rating === topRating) return "top-rated";
    return bus.durationMin === fastest ? "fastest" : "balanced";
  };
  return [...open]
    .sort((a, b) => score(a) - score(b) || a.departsAt.localeCompare(b.departsAt))
    .map((bus) => ({ bus, reason: reasonFor(bus) }));
}

export type SeatArea = "front" | "middle" | "back" | "window" | "lower" | "upper";

export interface SeatWish { count: number; area: SeatArea | null; seatType: "sleeper" | "seater" | null }

/** Row (and, in a cinema, column) the group should be close to. Null means no preference. */
function targetRow(rows: number[], area: SeatArea | null, isHall: boolean): number | null {
  const first = Math.min(...rows);
  const last = Math.max(...rows);
  if (area === "front") return first;
  if (area === "back") return last;
  if (area === "middle") return (first + last) / 2;
  // Two thirds back is the usual sweet spot in a cinema.
  return isHall ? first + (last - first) * 0.66 : null;
}

/**
 * Chooses free seats that are close together and fit the wish. Returns null
 * when there are not enough. Every free seat is tried as the centre of a group,
 * and the group with the lowest cost wins.
 */
export function suggestSeats(seats: readonly Seat[], wish: SeatWish): string[] | null {
  const fits = (seat: Seat) => {
    if (wish.area === "lower" || wish.area === "upper") {
      if (seat.deck !== wish.area) return false;
    }
    return wish.seatType === null || seat.deck === "hall" || isBerth(seat) === (wish.seatType === "sleeper");
  };
  const open = seats.filter((seat) => canPickSeat(seat) && fits(seat));
  if (open.length < wish.count) return null;

  const isHall = seats.some((seat) => seat.deck === "hall");
  const rowWanted = targetRow(seats.map((seat) => seat.row), wish.area, isHall);
  const middleCol = (Math.min(...seats.map((s) => s.col)) + Math.max(...seats.map((s) => s.col))) / 2;
  const edgeCols = [Math.min(...seats.map((s) => s.col)), Math.max(...seats.map((s) => s.col))];

  const ownCost = (seat: Seat): number =>
    (rowWanted === null ? seat.row * 0.05 : Math.abs(seat.row - rowWanted) * 4)
    + (isHall ? Math.abs(seat.col - middleCol) * 0.3 : 0)
    + (seat.deck === "upper" && wish.area !== "upper" ? 2 : 0)
    + (wish.area === "window" && !edgeCols.includes(seat.col) ? 8 : 0);
  const distance = (a: Seat, b: Seat): number =>
    (a.deck === b.deck ? 0 : 20) + Math.abs(a.row - b.row) * 2.5 + Math.abs(a.col - b.col);

  let best: { cost: number; group: Seat[] } | null = null;
  for (const centre of open) {
    const group = open
      .map((seat) => ({ seat, cost: distance(centre, seat) + ownCost(seat) }))
      .sort((a, b) => (a.seat === centre ? -1 : b.seat === centre ? 1 : a.cost - b.cost))
      .slice(0, wish.count);
    const cost = group.reduce((sum, member) => sum + member.cost, 0);
    if (!best || cost < best.cost) best = { cost, group: group.map((member) => member.seat) };
  }
  if (!best) return null;
  return best.group.sort((a, b) => a.deck.localeCompare(b.deck) || a.row - b.row || a.col - b.col).map((seat) => seat.seatNo);
}
