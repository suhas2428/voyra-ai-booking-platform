import "server-only";
import { adminDb } from "@/lib/db/clients";
import type { SeatHold } from "@/lib/domain/types";
import { holdSeatsSchema, validate, type HoldSeatsInput } from "@/lib/validation/schemas";
import { AppError, fromDatabase } from "./errors";

const DEADLOCK = "40P01";

/** Reserves every requested seat for 5 minutes, or none of them. */
export async function holdSeats(input: HoldSeatsInput, holderId: string): Promise<SeatHold> {
  const request = validate(holdSeatsSchema, input);
  const runHold = () => adminDb().rpc("hold_seats", {
    p_holder_id: holderId,
    // The generated types say string, but the function takes null for the unused one.
    p_trip_id: (request.kind === "bus" ? request.eventId : null) as string,
    p_show_id: (request.kind === "movie" ? request.eventId : null) as string,
    p_seats: request.seatNos,
  });

  let { data, error } = await runHold();
  // Two people swapping seats at once can deadlock. Postgres cancels one; trying again is safe.
  if (error?.code === DEADLOCK) ({ data, error } = await runHold());
  if (error) throw fromDatabase(error);

  const hold = data?.[0];
  if (!hold) throw new AppError("UNKNOWN");
  return {
    holdId: hold.hold_id, expiresAt: hold.expires_at, serverNow: new Date().toISOString(), seatNos: request.seatNos,
  };
}

export async function releaseHold(holderId: string): Promise<void> {
  const { error } = await adminDb().rpc("release_hold", { p_holder_id: holderId });
  if (error) throw fromDatabase(error);
}
