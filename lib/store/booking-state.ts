import { DEFAULT_BUS_FILTERS, type BusFilters, type DepartureSlot } from "@/lib/domain/bus-filters";
import type { RideProviderId } from "@/lib/domain/rides";
import type { SeatArea } from "@/lib/domain/recommend";
import type { IsoDate } from "@/lib/domain/time";
import type {
  BookingKind, BusSearch, Gender, MovieSearch, PreparedBooking, RideSearch, SeatHold,
} from "@/lib/domain/types";

/**
 * The shape of a booking in progress, and every change Voyra can make to it.
 * This file has no React in it, so the browser's store and the agent's server
 * tools apply exactly the same changes.
 */
export type BookingStep = "search" | "seats" | "passengers" | "review" | "payment";

export interface PassengerDraft { name: string; age: string; gender: Gender | "" }
export const EMPTY_PASSENGER: PassengerDraft = { name: "", age: "", gender: "" };

export type Selection =
  | { kind: "bus"; eventId: string; title: string }
  | { kind: "movie"; eventId: string; title: string }
  | { kind: "ride"; search: RideSearch; providerId: RideProviderId; title: string };

/** A hold with its end time on this device's own clock. */
export interface LocalHold { holdId: string; seatNos: string[]; endsAtMs: number }

/** A summary waiting for a yes. requestKey says which booking details it was made from. */
export interface LocalPrepared extends PreparedBooking { endsAtMs: number; requestKey: string }

/** What the traveller has asked for so far, kept so that one change never restarts the booking. */
export interface Wishes {
  kind: BookingKind | null;
  from: string | null;
  to: string | null;
  date: IsoDate | null;
  slot: DepartureSlot | null;
  seatType: "sleeper" | "seater" | null;
  isAc: boolean;
  isCheapest: boolean;
  city: string | null;
  movieId: string | null;
  pickup: string | null;
  drop: string | null;
  when: string;
  count: number | null;
  area: SeatArea | null;
  passengers: PassengerDraft[];
  /** The options last read out, in that order, so "the second one" has a meaning. */
  offeredIds: string[];
  /** A day Voyra suggested because nothing was left on the one asked for. */
  proposedDate: IsoDate | null;
}

export const EMPTY_WISHES: Wishes = {
  kind: null, from: null, to: null, date: null, slot: null, seatType: null, isAc: false, isCheapest: false,
  city: null, movieId: null, pickup: null, drop: null, when: "now", count: null, area: null,
  passengers: [], offeredIds: [], proposedDate: null,
};

export interface BookingData {
  step: BookingStep;
  busSearch: BusSearch | null;
  movieSearch: MovieSearch | null;
  rideSearch: RideSearch | null;
  busFilters: BusFilters;
  selection: Selection | null;
  seatNos: string[];
  boardingId: string | null;
  droppingId: string | null;
  hold: LocalHold | null;
  passengers: Record<string, PassengerDraft>;
  /** Where the PDF ticket goes, for example "+919876543210". */
  whatsapp: string | null;
  prepared: LocalPrepared | null;
  wishes: Wishes;
  /** Options Voyra is pointing at on screen. */
  highlightedIds: string[];
}

export const EMPTY_BOOKING: BookingData = {
  step: "search", busSearch: null, movieSearch: null, rideSearch: null, busFilters: DEFAULT_BUS_FILTERS,
  selection: null, seatNos: [], boardingId: null, droppingId: null, hold: null, passengers: {},
  whatsapp: null, prepared: null, wishes: EMPTY_WISHES, highlightedIds: [],
};

const NO_SEATS = { seatNos: [], boardingId: null, droppingId: null, hold: null, passengers: {}, prepared: null };

export type BookingAction =
  | { type: "busSearch"; search: BusSearch }
  | { type: "movieSearch"; search: MovieSearch }
  | { type: "rideSearch"; search: RideSearch }
  | { type: "filters"; filters: Partial<BusFilters> }
  | { type: "highlight"; ids: string[] }
  | { type: "select"; selection: Selection }
  | { type: "seats"; seatNos: string[] }
  | { type: "stops"; boardingId?: string; droppingId?: string }
  | { type: "hold"; hold: SeatHold }
  | { type: "passengers"; passengers: Record<string, PassengerDraft> }
  | { type: "whatsapp"; phone: string }
  | { type: "prepared"; prepared: PreparedBooking; requestKey: string }
  | { type: "wishes"; wishes: Partial<Wishes> }
  | { type: "leaveSelection" }
  | { type: "startOver" };

function isSameEvent(a: Selection | null, b: Selection): boolean {
  return a !== null && a.kind !== "ride" && b.kind !== "ride" && a.eventId === b.eventId;
}

/** The server's own "now" cancels out a wrong clock on this device. */
export function localEndMs(times: { expiresAt: string; serverNow: string }): number {
  return Date.now() + Date.parse(times.expiresAt) - Date.parse(times.serverNow);
}

/** Puts the travellers we already know into newly held seats, in order. */
function seatPassengers(data: BookingData, seatNos: string[]): Record<string, PassengerDraft> {
  const seated = seatNos.map((seatNo, i) => {
    const typed = data.passengers[seatNo];
    return [seatNo, (typed?.name ? typed : data.wishes.passengers[i]) ?? EMPTY_PASSENGER] as const;
  });
  return { ...data.passengers, ...Object.fromEntries(seated) };
}

/** The only place where a booking in progress changes. Returns just the changed parts. */
export function changeBooking(data: BookingData, action: BookingAction): Partial<BookingData> {
  switch (action.type) {
    case "busSearch": return { busSearch: action.search };
    case "movieSearch": return { movieSearch: action.search };
    case "rideSearch": return { rideSearch: action.search };
    case "filters": return { busFilters: { ...data.busFilters, ...action.filters } };
    case "highlight": return { highlightedIds: action.ids };
    // Picking a different trip or show clears the old seats.
    case "select": return isSameEvent(data.selection, action.selection)
      ? { selection: action.selection } : { selection: action.selection, ...NO_SEATS };
    case "seats": return { seatNos: action.seatNos };
    case "stops": return {
      ...(action.boardingId ? { boardingId: action.boardingId } : {}),
      ...(action.droppingId ? { droppingId: action.droppingId } : {}),
    };
    case "hold": return {
      hold: { holdId: action.hold.holdId, seatNos: action.hold.seatNos, endsAtMs: localEndMs(action.hold) },
      passengers: seatPassengers(data, action.hold.seatNos),
    };
    case "passengers": return { passengers: { ...data.passengers, ...action.passengers } };
    case "whatsapp": return { whatsapp: action.phone };
    case "prepared": return {
      step: "review",
      prepared: { ...action.prepared, endsAtMs: localEndMs(action.prepared), requestKey: action.requestKey },
    };
    case "wishes": return { wishes: { ...data.wishes, ...action.wishes } };
    case "leaveSelection": return { selection: null, step: "search", ...NO_SEATS };
    case "startOver": return { selection: null, step: "search", ...NO_SEATS, whatsapp: null, wishes: EMPTY_WISHES, highlightedIds: [] };
  }
}
