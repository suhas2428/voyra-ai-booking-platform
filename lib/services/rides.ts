import "server-only";
import { publicDb } from "@/lib/db/clients";
import { compareRideOptions, roadDistanceKm, type RideOption } from "@/lib/domain/rides";
import { parseIstLocal } from "@/lib/domain/time";
import { rideSearchSchema, validate, type RideSearchInput } from "@/lib/validation/schemas";
import { AppError, fromDatabase } from "./errors";

export interface RideComparison {
  cityName: string;
  pickup: string;
  drop: string;
  pickupAt: string;
  distanceKm: number;
  options: RideOption[];
}

export async function compareRides(input: RideSearchInput): Promise<RideComparison> {
  const search = validate(rideSearchSchema, input);
  const { data, error } = await publicDb().from("places")
    .select("id, name, lat, lng, city:cities(name)")
    .eq("city_id", search.city).in("id", [search.pickup, search.drop]);
  if (error) throw fromDatabase(error);
  const pickup = data.find((place) => place.id === search.pickup);
  const drop = data.find((place) => place.id === search.drop);
  if (!pickup || !drop) throw new AppError("INVALID_INPUT", "Choose a pickup and drop in the same city.");

  const pickupAt = search.when === "now" ? new Date() : parseIstLocal(search.when);
  const distanceKm = roadDistanceKm(pickup, drop);
  return {
    cityName: pickup.city.name,
    pickup: pickup.name,
    drop: drop.name,
    pickupAt: pickupAt.toISOString(),
    distanceKm,
    options: compareRideOptions(distanceKm, pickupAt, `${pickup.id}|${drop.id}`),
  };
}
