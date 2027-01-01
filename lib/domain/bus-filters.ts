import { istMinutesOfDay } from "./time";
import type { BusResult } from "./types";

export type DepartureSlot = "morning" | "afternoon" | "evening" | "night";
export type BusSort = "departure" | "price" | "duration" | "rating";

export interface BusFilters {
  ac: boolean;
  sleeper: boolean;
  seater: boolean;
  slots: DepartureSlot[];
  sort: BusSort;
}

export const DEFAULT_BUS_FILTERS: BusFilters = {
  ac: false, sleeper: false, seater: false, slots: [], sort: "departure",
};

export const DEPARTURE_SLOTS: Record<DepartureSlot, { label: string; hours: string }> = {
  morning: { label: "Morning", hours: "4 am to 12 pm" },
  afternoon: { label: "Afternoon", hours: "12 to 5 pm" },
  evening: { label: "Evening", hours: "5 to 9 pm" },
  night: { label: "Night", hours: "9 pm to 4 am" },
};

export function departureSlot(departsAt: string): DepartureSlot {
  const hour = istMinutesOfDay(new Date(departsAt)) / 60;
  if (hour >= 4 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

const COMPARATORS: Record<BusSort, (a: BusResult, b: BusResult) => number> = {
  departure: (a, b) => a.departsAt.localeCompare(b.departsAt),
  price: (a, b) => a.fromPriceInr - b.fromPriceInr,
  duration: (a, b) => a.durationMin - b.durationMin,
  rating: (a, b) => b.rating - a.rating,
};

export function applyBusFilters(buses: readonly BusResult[], filters: BusFilters): BusResult[] {
  return buses
    .filter((bus) => !filters.ac || bus.isAc)
    // Ticking both seat types means "either one", the same as ticking neither.
    .filter((bus) => filters.sleeper === filters.seater || (filters.sleeper ? bus.isSleeper : bus.isSeater))
    .filter((bus) => filters.slots.length === 0 || filters.slots.includes(departureSlot(bus.departsAt)))
    .sort((a, b) => COMPARATORS[filters.sort](a, b) || COMPARATORS.departure(a, b));
}

export function countActiveFilters(filters: BusFilters): number {
  return Number(filters.ac) + Number(filters.sleeper) + Number(filters.seater) + filters.slots.length;
}
