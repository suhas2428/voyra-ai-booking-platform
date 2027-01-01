import "server-only";
import { cache } from "react";
import { publicDb } from "@/lib/db/clients";
import type { Database } from "@/lib/db/database.types";
import type { City, Place, PopularRoute } from "@/lib/domain/types";
import { fromDatabase } from "./errors";

type CityRow = Pick<Database["public"]["Tables"]["cities"]["Row"], "id" | "name" | "name_ta" | "state" | "aliases">;

export function toCity(row: CityRow): City {
  return { id: row.id, name: row.name, nameTa: row.name_ta, state: row.state, aliases: row.aliases };
}

export const listCities = cache(async (): Promise<City[]> => {
  const { data, error } = await publicDb().from("cities").select("id, name, name_ta, state, aliases").order("name");
  if (error) throw fromDatabase(error);
  return data.map(toCity);
});

export const listPlaces = cache(async (): Promise<Place[]> => {
  const { data, error } = await publicDb().from("places").select("id, city_id, name, aliases").order("name");
  if (error) throw fromDatabase(error);
  return data.map((row) => ({ id: row.id, cityId: row.city_id, name: row.name, aliases: row.aliases }));
});

const ROUTE_COLUMNS = `id, distance_km, duration_min,
  from:cities!bus_routes_from_city_id_fkey(id, name, name_ta, state, aliases),
  to:cities!bus_routes_to_city_id_fkey(id, name, name_ta, state, aliases)` as const;

export async function listPopularRoutes(fromCityId?: string): Promise<PopularRoute[]> {
  let query = publicDb().from("bus_routes").select(ROUTE_COLUMNS).order("distance_km");
  query = fromCityId ? query.eq("from_city_id", fromCityId) : query.eq("is_popular", true).eq("from_city_id", "chennai");
  const { data, error } = await query;
  if (error) throw fromDatabase(error);
  return data.map((row) => ({
    id: row.id, from: toCity(row.from), to: toCity(row.to), distanceKm: row.distance_km, durationMin: row.duration_min,
  }));
}
