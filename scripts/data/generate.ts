/**
 * Builds the demo timetable. Everything is deterministic: the same date always
 * gives the same trips, seats and ids, so refreshing twice changes nothing.
 */
import { createHash } from "node:crypto";
import { addDays, istInstant, type IsoDate } from "../../lib/domain/time";
import { OPERATORS, ROUTE_PAIRS } from "./cities";
import { MOVIES, THEATRES } from "./movies";

export interface LayoutSeatRow {
  layout_id: string; seat_no: string; deck: "lower" | "upper" | "hall";
  row_no: number; col_no: number; category: string; price_factor: number;
}

/** A stable UUID made from a readable key. */
export function stableUuid(key: string): string {
  const hex = createHash("sha1").update(`voyra:${key}`).digest("hex");
  const variant = ((parseInt(hex[16] ?? "0", 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Small seeded random number generator (mulberry32). */
export function seededRandom(key: string): () => number {
  let state = createHash("sha1").update(key).digest().readUInt32LE(0);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(items: readonly T[], random: () => number): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("Cannot pick from an empty list");
  return item;
}

// ------------------------------------------------------------------ layouts

export const LAYOUTS = [
  { id: "sleeper-2-1", name: "Sleeper 2+1, two decks", kind: "bus" },
  { id: "seater-2-2", name: "Seater 2+2", kind: "bus" },
  { id: "hybrid-2-1", name: "Seats below, berths above", kind: "bus" },
  { id: "hall-large", name: "Large hall, 120 seats", kind: "movie" },
  { id: "hall-small", name: "Small hall, 80 seats", kind: "movie" },
] as const;

/** Column numbers leave a gap for the aisle. */
function berths(layoutId: string, deck: "lower" | "upper", rows: number, factor: number): LayoutSeatRow[] {
  const prefix = deck === "lower" ? "L" : "U";
  return Array.from({ length: rows }, (_, r) => [1, 3, 4].map((col, c): LayoutSeatRow => ({
    layout_id: layoutId, seat_no: `${prefix}${r * 3 + c + 1}`, deck, row_no: r + 1, col_no: col,
    category: `${deck}_berth`, price_factor: factor,
  }))).flat();
}

function busSeats(layoutId: string, rows: number, columns: readonly number[], factor: number): LayoutSeatRow[] {
  return Array.from({ length: rows }, (_, r) => columns.map((col, c): LayoutSeatRow => ({
    layout_id: layoutId, seat_no: `${r + 1}${"ABCD"[c]}`, deck: "lower", row_no: r + 1, col_no: col,
    category: "seater", price_factor: factor,
  }))).flat();
}

/** Row A is closest to the screen; the last two rows are recliners. */
function hallSeats(layoutId: string, rows: number, perSide: number): LayoutSeatRow[] {
  return Array.from({ length: rows }, (_, r) => {
    const category = r < 2 ? "front" : r >= rows - 2 ? "recliner" : "prime";
    const factor = category === "front" ? 0.7 : category === "recliner" ? 1.6 : 1;
    return Array.from({ length: perSide * 2 }, (_, c): LayoutSeatRow => ({
      layout_id: layoutId, seat_no: `${String.fromCharCode(65 + r)}${c + 1}`, deck: "hall",
      row_no: r + 1, col_no: c < perSide ? c + 1 : c + 2, category, price_factor: factor,
    }));
  }).flat();
}

export const LAYOUT_SEATS: LayoutSeatRow[] = [
  ...berths("sleeper-2-1", "lower", 6, 1.1),
  ...berths("sleeper-2-1", "upper", 6, 1),
  ...busSeats("seater-2-2", 10, [1, 2, 4, 5], 1),
  ...busSeats("hybrid-2-1", 10, [1, 3, 4], 0.75),
  ...berths("hybrid-2-1", "upper", 5, 1),
  ...hallSeats("hall-large", 10, 6),
  ...hallSeats("hall-small", 8, 5),
];

const SEATS_BY_LAYOUT = new Map(
  LAYOUTS.map((layout) => [layout.id as string, LAYOUT_SEATS.filter((s) => s.layout_id === layout.id)]),
);

// ------------------------------------------------------------------- routes

export const ROUTES = ROUTE_PAIRS.flatMap(([a, b, distance_km, duration_min, is_popular]) =>
  [[a, b] as const, [b, a] as const].map(([from, to]) => ({
    id: `${from}-${to}`, from_city_id: from, to_city_id: to, distance_km, duration_min, is_popular,
  })));

interface BusModel {
  type: string; layoutId: string; isAc: boolean; isSleeper: boolean; perKm: number; amenities: string[];
}
const AC_SLEEPER: BusModel = { type: "AC Sleeper", layoutId: "sleeper-2-1", isAc: true, isSleeper: true, perKm: 1.8, amenities: ["Blanket", "Charging point", "Water bottle"] };
const SLEEPER: BusModel = { type: "Non-AC Sleeper", layoutId: "sleeper-2-1", isAc: false, isSleeper: true, perKm: 1.3, amenities: ["Charging point"] };
const AC_SEATER: BusModel = { type: "AC Seater", layoutId: "seater-2-2", isAc: true, isSleeper: false, perKm: 1.35, amenities: ["Charging point", "Water bottle"] };
const SEATER: BusModel = { type: "Non-AC Seater", layoutId: "seater-2-2", isAc: false, isSleeper: false, perKm: 0.9, amenities: ["Reading light"] };
const AC_HYBRID: BusModel = { type: "AC Seater / Sleeper", layoutId: "hybrid-2-1", isAc: true, isSleeper: true, perKm: 1.65, amenities: ["Blanket", "Charging point"] };

type Departure = [hour: number, minute: number, model: BusModel];
const OVERNIGHT_BUSY: Departure[] = [[7, 0, AC_SEATER], [14, 15, AC_HYBRID], [20, 30, SLEEPER], [21, 30, AC_SLEEPER], [22, 30, AC_SLEEPER], [23, 15, AC_HYBRID]];
const OVERNIGHT: Departure[] = [[20, 45, AC_HYBRID], [22, 0, AC_SLEEPER]];
const DAY_BUSY: Departure[] = [[6, 0, SEATER], [9, 30, AC_SEATER], [13, 30, AC_SEATER], [17, 45, AC_SEATER], [21, 0, AC_HYBRID]];
const DAY: Departure[] = [[7, 30, AC_SEATER], [18, 0, SEATER]];

function isWeekend(date: IsoDate): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 5 || day === 6;
}

export interface TripRow {
  id: string; route_id: string; operator_id: string; layout_id: string; bus_type: string;
  is_ac: boolean; is_sleeper: boolean; amenities: string[]; departs_at: string; arrives_at: string; base_fare_inr: number;
}

export function generateTrips(startDate: IsoDate, days: number): TripRow[] {
  return Array.from({ length: days }, (_, d) => addDays(startDate, d)).flatMap((date) =>
    ROUTES.flatMap((route) => {
      const isLong = route.duration_min >= 300;
      const timetable = isLong
        ? (route.is_popular ? OVERNIGHT_BUSY : OVERNIGHT)
        : (route.is_popular ? DAY_BUSY : DAY);
      return timetable.map(([hour, minute, model], index): TripRow => {
        // Operator and minute are fixed per route, like a real timetable.
        const routeRandom = seededRandom(`${route.id}|${index}`);
        const operator = pick(OPERATORS, routeRandom);
        const departs = istInstant(date, hour * 60 + minute + Math.floor(routeRandom() * 6) * 5);
        const runMinutes = route.duration_min + Math.floor(routeRandom() * 7) * 5 - 15;
        const quality = 0.9 + (operator[2] - 3.5) * 0.15;
        const fare = (110 + route.distance_km * model.perKm) * quality * (isWeekend(date) ? 1.15 : 1);
        return {
          id: stableUuid(`trip|${route.id}|${date}|${index}`),
          route_id: route.id, operator_id: operator[0], layout_id: model.layoutId, bus_type: model.type,
          is_ac: model.isAc, is_sleeper: model.isSleeper, amenities: model.amenities,
          departs_at: departs.toISOString(),
          arrives_at: new Date(departs.getTime() + runMinutes * 60_000).toISOString(),
          base_fare_inr: Math.round(fare / 10) * 10,
        };
      });
    }));
}

// -------------------------------------------------------------------- shows

const SHOW_TIMES = [[10, 15], [14, 0], [18, 15], [21, 45]] as const;

export interface ShowRow {
  id: string; movie_id: string; theatre_id: string; layout_id: string; screen_name: string;
  starts_at: string; ends_at: string; base_price_inr: number;
}

export function generateShows(startDate: IsoDate, days: number): ShowRow[] {
  const runtimes = new Map(MOVIES.map((m) => [m.id, m.runtimeMin]));
  return Array.from({ length: days }, (_, d) => d).flatMap((d) => {
    const date = addDays(startDate, d);
    // Counting from a fixed day keeps each date's schedule the same on every run.
    const dayNumber = Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
    return THEATRES.flatMap((theatre, t) => theatre.screens.flatMap((screen, s) =>
      SHOW_TIMES.map(([hour, minute], slot): ShowRow => {
        const movieId = screen.movieIds[(slot + dayNumber) % screen.movieIds.length];
        const runtime = movieId ? runtimes.get(movieId) : undefined;
        if (!movieId || !runtime) throw new Error(`Unknown film on ${theatre.id} ${screen.name}`);
        const starts = istInstant(date, hour * 60 + minute + ((t * 2 + s) % 4) * 10);
        return {
          id: stableUuid(`show|${theatre.id}|${s}|${date}|${slot}`),
          movie_id: movieId, theatre_id: theatre.id, layout_id: screen.layoutId, screen_name: screen.name,
          starts_at: starts.toISOString(),
          ends_at: new Date(starts.getTime() + (runtime + 15) * 60_000).toISOString(),
          base_price_inr: screen.basePriceInr + (isWeekend(date) ? 30 : 0),
        };
      })));
  });
}

// ---------------------------------------------------------------- occupancy

const OCCUPANCY_LEVELS = [0.1, 0.2, 0.3, 0.35, 0.45, 0.5, 0.6, 0.75, 0.9] as const;

/** Seats already sold on a trip or show. Popular seats sell first. */
export function soldSeats(eventId: string, layoutId: string): string[] {
  const seats = SEATS_BY_LAYOUT.get(layoutId);
  if (!seats) throw new Error(`Unknown layout ${layoutId}`);
  const random = seededRandom(`sold|${eventId}`);
  const level = pick(OCCUPANCY_LEVELS, random);
  const middleCol = Math.max(...seats.map((s) => s.col_no)) / 2;
  return seats
    .map((seat) => {
      const comfort = seat.deck === "hall"
        ? seat.row_no * 0.05 - Math.abs(seat.col_no - middleCol) * 0.04
        : (seat.deck === "lower" ? 0.25 : 0) + (seat.col_no === 1 ? 0.15 : 0);
      return { seatNo: seat.seat_no, rank: random() + comfort };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, Math.round(seats.length * level))
    .map((s) => s.seatNo);
}
