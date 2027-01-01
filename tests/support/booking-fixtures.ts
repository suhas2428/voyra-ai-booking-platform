import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { adminDb, type Db } from "@/lib/db/clients";
import type { Database } from "@/lib/db/database.types";
import { addDays, istDateOf } from "@/lib/domain/time";
import type { BusTripDetail, ShowDetail } from "@/lib/domain/types";
import type { Customer } from "@/lib/services/bookings";
import { getBusSeats, searchBuses } from "@/lib/services/buses";
import { getShowSeats, getShowtimes } from "@/lib/services/movies";

export const TOMORROW = addDays(istDateOf(new Date()), 1);
export const IN_THREE_DAYS = addDays(TOMORROW, 2);

export interface TestUser extends Customer { db: Db }

/** Creates a real login, so row level security is tested with a real token. */
export async function createUser(name: string): Promise<TestUser> {
  const email = `test-${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await adminDb().auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: name },
  });
  if (error) throw error;
  const db = createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const signedIn = await db.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  return { userId: data.user.id, name, holderId: randomUUID(), db };
}

/** Deleting the login also deletes its bookings and frees the seats. */
export async function deleteUsers(users: Customer[]): Promise<void> {
  await Promise.all(users.map((user) => adminDb().auth.admin.deleteUser(user.userId)));
}

/** Any bus with at least `seats` free seats. */
export async function findBus(seats: number, date = TOMORROW): Promise<BusTripDetail & { free: string[] }> {
  const buses = await searchBuses({ from: "chennai", to: "madurai", date });
  const bus = buses.find((b) => b.seatsLeft >= seats);
  if (!bus) throw new Error("No bus with enough free seats. Run npm run demo:refresh.");
  const trip = await getBusSeats(bus.id, null);
  return { ...trip, free: trip.seats.filter((s) => s.status === "available").map((s) => s.seatNo) };
}

export async function findShow(seats: number): Promise<ShowDetail & { free: string[] }> {
  const theatres = await getShowtimes({ city: "chennai", movieId: "kadaisi-bus", date: TOMORROW });
  const slot = theatres.flatMap((t) => t.shows).find((s) => s.seatsLeft >= seats);
  if (!slot) throw new Error("No show with enough free seats. Run npm run demo:refresh.");
  const show = await getShowSeats(slot.id, null);
  return { ...show, free: show.seats.filter((s) => s.status === "available").map((s) => s.seatNo) };
}

export async function expireHold(holdId: string): Promise<void> {
  const { error } = await adminDb().from("seat_holds")
    .update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", holdId);
  if (error) throw error;
}
