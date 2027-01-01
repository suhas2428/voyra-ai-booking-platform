import "server-only";
import { adminDb } from "@/lib/db/clients";
import { seatPrice } from "@/lib/domain/pricing";
import type { Seat, SeatStatus } from "@/lib/domain/types";
import { fromDatabase } from "./errors";

/** No real holder has this id, so a visitor without a hold never sees "yours". */
const NOBODY = "00000000-0000-0000-0000-000000000000";

export type SeatEvent = { tripId: string } | { showId: string };

export async function loadSeats(event: SeatEvent, baseInr: number, holderId: string | null): Promise<Seat[]> {
  const isTrip = "tripId" in event;
  const { data, error } = await adminDb().rpc("get_seat_map", {
    // The generated types say string, but the function takes null for the unused one.
    p_trip_id: (isTrip ? event.tripId : null) as string,
    p_show_id: (isTrip ? null : event.showId) as string,
    p_holder_id: holderId ?? NOBODY,
  });
  if (error) throw fromDatabase(error);
  return data.map((row) => ({
    seatNo: row.seat_no,
    deck: row.deck as Seat["deck"],
    row: row.row_no,
    col: row.col_no,
    category: row.category,
    priceInr: seatPrice(baseInr, row.price_factor),
    status: row.status as SeatStatus,
  }));
}
