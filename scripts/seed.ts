/**
 * Fills the database with demo data for today and the next 13 days.
 *
 *   npm run demo:refresh   adds missing days, removes past ones, keeps bookings
 *   npm run demo:reset     deletes every trip, show and booking, then starts fresh
 */
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/db/database.types";
import { BOOKING_WINDOW_DAYS, istDateOf, istInstant } from "../lib/domain/time";
import { supabaseEnv } from "../lib/supabase-env";
import { CITIES, OPERATORS, slug } from "./data/cities";
import { generateShows, generateTrips, LAYOUT_SEATS, LAYOUTS, ROUTES, soldSeats } from "./data/generate";
import { MOVIES, THEATRES } from "./data/movies";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey } = supabaseEnv(process.env);
if (!url || !secretKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY. Copy .env.example to .env.local and fill it in.");
  process.exit(1);
}

const db = createClient<Database>(url, secretKey, { auth: { persistSession: false } });
type Claim = Database["public"]["Tables"]["seat_claims"]["Insert"];
type WriteResult = PromiseLike<{ error: { message: string } | null }>;

async function must(step: string, write: WriteResult): Promise<void> {
  const { error } = await write;
  if (error) throw new Error(`${step}: ${error.message}`);
}

function chunks<T>(rows: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size));
}

async function inBatches<T>(rows: readonly T[], size: number, write: (batch: T[]) => Promise<void>): Promise<void> {
  for (const group of chunks(chunks(rows, size), 4)) await Promise.all(group.map(write));
}

async function wipe(): Promise<void> {
  const any = "00000000-0000-0000-0000-000000000000";
  await must("clear intents", db.from("booking_intents").delete().neq("id", any));
  await must("clear bookings", db.from("bookings").delete().neq("id", any));
  await must("clear holds", db.from("seat_holds").delete().neq("id", any));
  await must("clear trips", db.from("bus_trips").delete().neq("id", any));
  await must("clear shows", db.from("shows").delete().neq("id", any));
}

async function saveCatalogue(): Promise<void> {
  await must("cities", db.from("cities").upsert(CITIES.map((c) => ({
    id: c.id, name: c.name, name_ta: c.nameTa, state: c.state, aliases: c.aliases, lat: c.lat, lng: c.lng,
  }))));
  await must("places", db.from("places").upsert(CITIES.flatMap((c) => c.places.map(([name, lat, lng, ...aliases]) => ({
    id: `${c.id}-${slug(name)}`, city_id: c.id, name, lat, lng, aliases,
  })))));
  await must("bus stops", db.from("bus_stops").upsert(CITIES.flatMap((c) => c.stops.map(([name, landmark, offset]) => ({
    id: `${c.id}-${slug(name)}`, city_id: c.id, name, landmark, offset_min: offset,
  })))));
  await must("operators", db.from("bus_operators").upsert(OPERATORS.map(([id, name, rating]) => ({ id, name, rating }))));
  await must("routes", db.from("bus_routes").upsert(ROUTES));
  await must("layouts", db.from("seat_layouts").upsert([...LAYOUTS]));
  await must("layout seats", db.from("layout_seats").upsert(LAYOUT_SEATS));
  await must("movies", db.from("movies").upsert(MOVIES.map((m, i) => ({
    id: m.id, title: m.title, title_ta: m.titleTa, language: m.language, genres: m.genres, runtime_min: m.runtimeMin,
    certificate: m.certificate, synopsis: m.synopsis, poster_path: `/posters/${m.id}.svg`, sort_order: i,
  }))));
  await must("theatres", db.from("theatres").upsert(THEATRES.map((t) => ({
    id: t.id, city_id: t.cityId, name: t.name, area: t.area, features: t.features,
  }))));
}

/** Inserts only rows that do not exist yet, and sells demo seats only on those. */
async function saveTimetable(): Promise<{ trips: number; shows: number; sold: number }> {
  const today = istDateOf(new Date());
  const trips = generateTrips(today, BOOKING_WINDOW_DAYS);
  const shows = generateShows(today, BOOKING_WINDOW_DAYS);
  const newTrips = new Set<string>();
  const newShows = new Set<string>();

  await inBatches(trips, 500, async (batch) => {
    const { data, error } = await db.from("bus_trips").upsert(batch, { ignoreDuplicates: true }).select("id");
    if (error) throw new Error(`trips: ${error.message}`);
    data.forEach((row) => newTrips.add(row.id));
  });
  await inBatches(shows, 500, async (batch) => {
    const { data, error } = await db.from("shows").upsert(batch, { ignoreDuplicates: true }).select("id");
    if (error) throw new Error(`shows: ${error.message}`);
    data.forEach((row) => newShows.add(row.id));
  });

  const claims: Claim[] = [
    ...trips.filter((t) => newTrips.has(t.id)).flatMap((t) =>
      soldSeats(t.id, t.layout_id).map((seat_no) => ({ trip_id: t.id, show_id: null, seat_no, state: "booked" as const }))),
    ...shows.filter((s) => newShows.has(s.id)).flatMap((s) =>
      soldSeats(s.id, s.layout_id).map((seat_no) => ({ trip_id: null, show_id: s.id, seat_no, state: "booked" as const }))),
  ];
  await inBatches(claims, 2500, (batch) => must("sold seats", db.from("seat_claims").insert(batch)));
  return { trips: newTrips.size, shows: newShows.size, sold: claims.length };
}

async function removePastDays(): Promise<void> {
  const startOfToday = istInstant(istDateOf(new Date()), 0).toISOString();
  await must("old trips", db.from("bus_trips").delete().lt("departs_at", startOfToday));
  await must("old shows", db.from("shows").delete().lt("starts_at", startOfToday));
  await must("old intents", db.from("booking_intents").delete().lt("expires_at", startOfToday));
}

async function main(): Promise<void> {
  const isReset = process.argv.includes("--reset");
  if (isReset) await wipe();
  await saveCatalogue();
  await removePastDays();
  const added = await saveTimetable();
  console.log(`${isReset ? "Reset" : "Refresh"} complete: ${added.trips} bus trips, ${added.shows} shows and ${added.sold} sold seats added.`);
}

main().catch((error: unknown) => {
  console.error("Seeding failed.", error instanceof Error ? error.message : error);
  process.exit(1);
});
