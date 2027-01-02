import { z } from "zod";
import { MAX_SEATS_PER_BOOKING } from "@/lib/domain/pricing";
import { RIDE_PROVIDERS } from "@/lib/domain/rides";
import type { BookingAction, BookingData } from "@/lib/store/booking-state";
import type { SpeechLanguage, Style } from "./language";

/** What the browser and /api/voyra send each other. */
export const MAX_MESSAGE_LENGTH = 400;
export const MAX_HISTORY = 12;

const id = z.string().max(80);
const nullableId = id.nullable();
const day = z.string().max(10);
const slot = z.enum(["morning", "afternoon", "evening", "night"]);
const passenger = z.object({ name: z.string().max(60), age: z.string().max(3), gender: z.enum(["female", "male", "other", ""]) });
const seatNos = z.array(z.string().max(4)).max(MAX_SEATS_PER_BOOKING);
const rideSearch = z.object({ city: id, pickup: id, drop: id, when: z.string().max(16) });

/** The browser's copy of the booking. It holds choices only: prices and seat status are read again on the server. */
const bookingSchema = z.object({
  step: z.enum(["search", "seats", "passengers", "review", "payment"]),
  busSearch: z.object({ from: id, to: id, date: day }).nullable(),
  movieSearch: z.object({ city: id, date: day }).nullable(),
  rideSearch: rideSearch.nullable(),
  busFilters: z.object({
    ac: z.boolean(), sleeper: z.boolean(), seater: z.boolean(), slots: z.array(slot).max(4),
    sort: z.enum(["departure", "price", "duration", "rating"]),
  }),
  selection: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("bus"), eventId: z.uuid(), title: z.string().max(120) }),
    z.object({ kind: z.literal("movie"), eventId: z.uuid(), title: z.string().max(120) }),
    z.object({ kind: z.literal("ride"), search: rideSearch, providerId: z.enum(RIDE_PROVIDERS), title: z.string().max(120) }),
  ]).nullable(),
  seatNos,
  boardingId: nullableId,
  droppingId: nullableId,
  hold: z.object({ holdId: z.uuid(), seatNos, endsAtMs: z.number() }).nullable(),
  passengers: z.record(z.string().max(4), passenger),
  whatsapp: z.string().max(16).nullable(),
  wishes: z.object({
    kind: z.enum(["bus", "movie", "ride"]).nullable(),
    from: nullableId, to: nullableId, date: day.nullable(), slot: slot.nullable(),
    seatType: z.enum(["sleeper", "seater"]).nullable(), isAc: z.boolean(), isCheapest: z.boolean(),
    city: nullableId, movieId: nullableId, pickup: nullableId, drop: nullableId, when: z.string().max(16),
    count: z.number().int().min(1).max(MAX_SEATS_PER_BOOKING).nullable(),
    area: z.enum(["front", "middle", "back", "window", "lower", "upper"]).nullable(),
    passengers: z.array(passenger).max(MAX_SEATS_PER_BOOKING),
    offeredIds: z.array(id).max(20),
    proposedDate: day.nullable(),
  }),
});

export const turnRequestSchema = z.object({
  message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  recognition: z.enum(["ta-IN", "en-IN"]),
  hasTamilVoice: z.boolean(),
  history: z.array(z.object({ role: z.enum(["user", "voyra"]), text: z.string().max(1000) })).max(MAX_HISTORY),
  booking: bookingSchema,
  /** The traveller switched to Demo Mode, for example when Gemini is busy. */
  useDemo: z.boolean().default(false),
});
export type TurnRequest = z.output<typeof turnRequestSchema>;
export type BookingSnapshot = Omit<BookingData, "prepared" | "highlightedIds">;

/** One change for the browser to make, in order. */
export type AgentAction =
  | BookingAction
  | { type: "navigate"; path: string }
  /** Opens the login page. Afterwards the app reads back the booking, repeats the request, or just says hello. */
  | { type: "login"; path: string; resume: "review" | "repeat" | "nothing" };

/** Something only the app may confirm, after a clear yes. The AI never sees the token. */
export type Pending =
  | { kind: "book"; token: string; endsAtMs: number }
  | { kind: "cancel"; token: string; endsAtMs: number; code: string };

export type VoyraMode = "live" | "demo";

export interface TurnResponse {
  displayText: string;
  speechText: string;
  speechLanguage: SpeechLanguage;
  englishText: string;
  style: Style;
  actions: AgentAction[];
  pending: Pending | null;
  mode: VoyraMode;
  /** True when Gemini could not answer this time. */
  isBusy: boolean;
}
