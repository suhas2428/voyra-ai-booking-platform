import "server-only";
import { z } from "zod";
import { adminDb } from "@/lib/db/clients";
import { priceRide, priceSeats } from "@/lib/domain/pricing";
import { RIDE_PROVIDERS } from "@/lib/domain/rides";
import type { BookingSummary, Seat } from "@/lib/domain/types";
import { passengerSchema, type prepareBookingSchema } from "@/lib/validation/schemas";
import { getBusSeats } from "./buses";
import { AppError, fromDatabase } from "./errors";
import { getShowSeats } from "./movies";
import { compareRides } from "./rides";

type PrepareInput = z.output<typeof prepareBookingSchema>;
type InputOf<K extends PrepareInput["kind"]> = Extract<PrepareInput, { kind: K }>;

const placeSchema = z.object({ label: z.string(), detail: z.string(), time: z.string() });

/** Checks the JSON stored in the database before the app trusts its shape. */
export const summarySchema: z.ZodType<BookingSummary> = z.object({
  kind: z.enum(["bus", "movie", "ride"]),
  title: z.string(),
  subtitle: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  from: placeSchema,
  to: placeSchema.nullable(),
  bookedBy: z.string(),
  seats: z.array(z.object({
    seatNo: z.string(), category: z.string(), priceInr: z.number(), passenger: passengerSchema.optional(),
  })),
  subtotalInr: z.number(),
  feeInr: z.number(),
  totalInr: z.number(),
  isFareEstimated: z.boolean(),
  whatsapp: z.string().optional(),
  movieId: z.string().optional(),
  providerId: z.enum(RIDE_PROVIDERS).optional(),
});

interface ActiveHold { tripId: string | null; showId: string | null; expiresAt: string }

export async function getActiveHold(holdId: string, holderId: string): Promise<ActiveHold> {
  const { data, error } = await adminDb().from("seat_holds")
    .select("trip_id, show_id, expires_at").eq("id", holdId).eq("holder_id", holderId).maybeSingle();
  if (error) throw fromDatabase(error);
  if (!data || Date.parse(data.expires_at) <= Date.now()) throw new AppError("HOLD_EXPIRED");
  return { tripId: data.trip_id, showId: data.show_id, expiresAt: data.expires_at };
}

function heldSeats(seats: Seat[]): Seat[] {
  const held = seats.filter((seat) => seat.status === "yours");
  if (held.length === 0) throw new AppError("HOLD_EXPIRED");
  return held;
}

export async function summariseBus(
  input: InputOf<"bus">, hold: ActiveHold, holderId: string, bookedBy: string,
): Promise<BookingSummary> {
  if (!hold.tripId) throw new AppError("INVALID_INPUT");
  const trip = await getBusSeats(hold.tripId, holderId);
  const boarding = trip.boardingPoints.find((point) => point.id === input.boardingId);
  const dropping = trip.droppingPoints.find((point) => point.id === input.droppingId);
  if (!boarding || !dropping) throw new AppError("INVALID_INPUT", "Choose a boarding and a dropping point.");

  const held = heldSeats(trip.seats);
  const bySeat = new Map(input.passengers.map(({ seatNo, ...passenger }) => [seatNo, passenger]));
  if (bySeat.size !== held.length || held.some((seat) => !bySeat.has(seat.seatNo))) {
    throw new AppError("INVALID_INPUT", "Enter one passenger for every seat you hold.");
  }
  return {
    kind: "bus",
    title: `${trip.from.name} to ${trip.to.name}`,
    subtitle: `${trip.operator}, ${trip.busType}`,
    startsAt: trip.departsAt,
    endsAt: trip.arrivesAt,
    from: { label: trip.from.name, detail: `${boarding.name}, ${boarding.landmark}`, time: boarding.time },
    to: { label: trip.to.name, detail: `${dropping.name}, ${dropping.landmark}`, time: dropping.time },
    bookedBy,
    seats: held.map((seat) => ({
      seatNo: seat.seatNo, category: seat.category, priceInr: seat.priceInr, passenger: bySeat.get(seat.seatNo),
    })),
    ...priceSeats(held.map((seat) => seat.priceInr)),
    isFareEstimated: false,
  };
}

export async function summariseMovie(hold: ActiveHold, holderId: string, bookedBy: string): Promise<BookingSummary> {
  if (!hold.showId) throw new AppError("INVALID_INPUT");
  const show = await getShowSeats(hold.showId, holderId);
  const held = heldSeats(show.seats);
  return {
    kind: "movie",
    title: show.movie.title,
    subtitle: `${show.movie.language}, ${show.movie.certificate}`,
    startsAt: show.startsAt,
    endsAt: show.endsAt,
    from: { label: show.theatreName, detail: `${show.theatreArea}, ${show.city.name}. ${show.screenName}`, time: show.startsAt },
    to: null,
    bookedBy,
    seats: held.map((seat) => ({ seatNo: seat.seatNo, category: seat.category, priceInr: seat.priceInr })),
    ...priceSeats(held.map((seat) => seat.priceInr)),
    isFareEstimated: false,
    movieId: show.movie.id,
  };
}

/** The fare is worked out again here, so a fare sent by the browser is never used. */
export async function summariseRide(input: InputOf<"ride">, bookedBy: string): Promise<BookingSummary> {
  const { city, pickup, drop, when, providerId } = input;
  const comparison = await compareRides({ city, pickup, drop, when });
  const option = comparison.options.find((o) => o.providerId === providerId);
  if (!option) throw new AppError("NOT_FOUND");
  const pickupAt = new Date(Date.parse(comparison.pickupAt) + option.waitMin * 60_000);
  const dropAt = new Date(pickupAt.getTime() + option.travelMin * 60_000);
  return {
    kind: "ride",
    title: `${comparison.pickup} to ${comparison.drop}`,
    subtitle: `Demo bike ride at ${option.providerName} rates`,
    startsAt: pickupAt.toISOString(),
    endsAt: dropAt.toISOString(),
    from: { label: comparison.pickup, detail: `${comparison.cityName}. Estimated pickup`, time: pickupAt.toISOString() },
    to: { label: comparison.drop, detail: `${comparison.distanceKm} km. Estimated drop`, time: dropAt.toISOString() },
    bookedBy,
    seats: [],
    ...priceRide(option.estimatedFareInr),
    isFareEstimated: true,
    providerId,
  };
}
