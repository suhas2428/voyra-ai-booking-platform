import type { RideProviderId } from "./rides";
import type { IsoDate } from "./time";

/** Plain data shapes shared by the services, the store, the UI and (Phase 2) the voice agent. */
export type BookingKind = "bus" | "movie" | "ride";
export type BookingStatus = "confirmed" | "cancelled";
export type Gender = "female" | "male" | "other";
export type SeatStatus = "available" | "held" | "booked" | "yours";

export interface City { id: string; name: string; nameTa: string; state: string; aliases: string[] }
export interface Place { id: string; cityId: string; name: string; aliases: string[] }
export interface PopularRoute {
  id: string; from: City; to: City; distanceKm: number; durationMin: number;
}

export interface BusResult {
  id: string;
  operator: string;
  rating: number;
  busType: string;
  isAc: boolean;
  isSleeper: boolean;
  isSeater: boolean;
  amenities: string[];
  departsAt: string;
  arrivesAt: string;
  durationMin: number;
  distanceKm: number;
  fromPriceInr: number;
  seatsLeft: number;
  totalSeats: number;
}

export interface Seat {
  seatNo: string;
  deck: "lower" | "upper" | "hall";
  row: number;
  col: number;
  category: string;
  priceInr: number;
  status: SeatStatus;
}

export interface StopPoint { id: string; name: string; landmark: string; time: string }

export interface BusTripDetail {
  id: string;
  from: City;
  to: City;
  operator: string;
  rating: number;
  busType: string;
  isSleeper: boolean;
  amenities: string[];
  departsAt: string;
  arrivesAt: string;
  boardingPoints: StopPoint[];
  droppingPoints: StopPoint[];
  seats: Seat[];
}

export interface Movie {
  id: string;
  title: string;
  titleTa: string;
  language: string;
  genres: string[];
  runtimeMin: number;
  certificate: string;
  synopsis: string;
  posterPath: string;
}

export interface ShowSlot {
  id: string;
  screenName: string;
  startsAt: string;
  fromPriceInr: number;
  seatsLeft: number;
  totalSeats: number;
}

export interface TheatreShowtimes {
  theatreId: string; name: string; area: string; features: string[]; shows: ShowSlot[];
}

export interface ShowDetail {
  id: string;
  movie: Movie;
  city: City;
  theatreName: string;
  theatreArea: string;
  screenName: string;
  startsAt: string;
  endsAt: string;
  seats: Seat[];
}

export interface SeatHold { holdId: string; expiresAt: string; serverNow: string; seatNos: string[] }

export interface Passenger { name: string; age: number; gender: Gender }

export interface SummarySeat {
  seatNo: string; category: string; priceInr: number; passenger?: Passenger | undefined;
}

/** Everything printed on the review screen and on the ticket. */
export interface BookingSummary {
  kind: BookingKind;
  title: string;
  subtitle: string;
  startsAt: string;
  endsAt: string;
  from: { label: string; detail: string; time: string };
  to: { label: string; detail: string; time: string } | null;
  bookedBy: string;
  seats: SummarySeat[];
  subtotalInr: number;
  feeInr: number;
  totalInr: number;
  isFareEstimated: boolean;
  /** Where the PDF ticket goes, for example "+919876543210". Missing on tickets booked before this existed. */
  whatsapp?: string | undefined;
  /** Ids needed to draw posters or open the provider's site. */
  movieId?: string | undefined;
  providerId?: RideProviderId | undefined;
}

export interface PreparedBooking {
  token: string; expiresAt: string; serverNow: string; summary: BookingSummary;
}

export interface PreparedCancellation {
  token: string;
  expiresAt: string;
  serverNow: string;
  code: string;
  refundInr: number;
  refundPercent: number;
  refundReason: string;
}

export interface Booking {
  code: string;
  kind: BookingKind;
  status: BookingStatus;
  createdAt: string;
  refundInr: number | null;
  /** True while it can still be cancelled. */
  isUpcoming: boolean;
  summary: BookingSummary;
}

/**
 * How the PDF ticket reaches the traveller's WhatsApp.
 * "manual" means VOYRA cannot send by itself, so the traveller taps send.
 */
export interface TicketDelivery {
  status: "manual" | "sending" | "sent" | "failed";
  phone: string | null;
  /** Opens WhatsApp with the message and the PDF link already typed. */
  chatUrl: string;
  message: string | null;
  canRetry: boolean;
}

export interface BusSearch { from: string; to: string; date: IsoDate }
export interface MovieSearch { city: string; date: IsoDate }
export interface RideSearch { city: string; pickup: string; drop: string; /** "now" or an IST datetime-local value */ when: string }
