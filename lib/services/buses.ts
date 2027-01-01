import "server-only";
import { adminDb, publicDb } from "@/lib/db/clients";
import { seatPrice } from "@/lib/domain/pricing";
import { minutesBetween } from "@/lib/domain/time";
import type { BusResult, BusTripDetail, StopPoint } from "@/lib/domain/types";
import { busSearchSchema, eventIdSchema, validate, type BusSearchInput } from "@/lib/validation/schemas";
import { toCity } from "./catalogue";
import { AppError, fromDatabase } from "./errors";
import { loadSeats } from "./seat-map";

export async function searchBuses(input: BusSearchInput): Promise<BusResult[]> {
  const search = validate(busSearchSchema, input);
  const { data, error } = await adminDb().rpc("search_bus_trips", {
    p_from: search.from, p_to: search.to, p_date: search.date,
  });
  if (error) throw fromDatabase(error);
  return data.map((row) => ({
    id: row.id,
    operator: row.operator_name,
    rating: row.operator_rating,
    busType: row.bus_type,
    isAc: row.is_ac,
    isSleeper: row.is_sleeper,
    isSeater: /seater/i.test(row.bus_type),
    amenities: row.amenities,
    departsAt: row.departs_at,
    arrivesAt: row.arrives_at,
    durationMin: minutesBetween(row.departs_at, row.arrives_at),
    distanceKm: row.distance_km,
    fromPriceInr: seatPrice(row.base_fare_inr, row.min_factor),
    seatsLeft: row.seats_left,
    totalSeats: row.total_seats,
  }));
}

const TRIP_COLUMNS = `id, bus_type, is_sleeper, amenities, departs_at, arrives_at, base_fare_inr,
  operator:bus_operators(name, rating),
  route:bus_routes(
    from:cities!bus_routes_from_city_id_fkey(id, name, name_ta, state, aliases, stops:bus_stops(*)),
    to:cities!bus_routes_to_city_id_fkey(id, name, name_ta, state, aliases, stops:bus_stops(*))
  )` as const;

interface StopRow { id: string; name: string; landmark: string; offset_min: number }

function toStopPoints(stops: StopRow[], startIso: string): StopPoint[] {
  return [...stops]
    .sort((a, b) => a.offset_min - b.offset_min)
    .map((stop) => ({
      id: stop.id, name: stop.name, landmark: stop.landmark,
      time: new Date(Date.parse(startIso) + stop.offset_min * 60_000).toISOString(),
    }));
}

/** One bus with its stops and live seat map. */
export async function getBusSeats(tripId: string, holderId: string | null): Promise<BusTripDetail> {
  const id = validate(eventIdSchema, tripId);
  const { data: trip, error } = await publicDb().from("bus_trips").select(TRIP_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw fromDatabase(error);
  if (!trip) throw new AppError("NOT_FOUND");
  if (Date.parse(trip.departs_at) <= Date.now()) throw new AppError("DEPARTED");

  return {
    id: trip.id,
    from: toCity(trip.route.from),
    to: toCity(trip.route.to),
    operator: trip.operator.name,
    rating: trip.operator.rating,
    busType: trip.bus_type,
    isSleeper: trip.is_sleeper,
    amenities: trip.amenities,
    departsAt: trip.departs_at,
    arrivesAt: trip.arrives_at,
    boardingPoints: toStopPoints(trip.route.from.stops, trip.departs_at),
    droppingPoints: toStopPoints(trip.route.to.stops, trip.arrives_at),
    seats: await loadSeats({ tripId: trip.id }, trip.base_fare_inr, holderId),
  };
}
