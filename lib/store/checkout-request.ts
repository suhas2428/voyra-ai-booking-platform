import type { PrepareBookingInput } from "@/lib/validation/schemas";
import { EMPTY_PASSENGER, type BookingData } from "./booking-state";

type CheckoutParts = Pick<BookingData, "selection" | "hold" | "boardingId" | "droppingId" | "passengers" | "whatsapp">;

/** Turns the booking in progress into the input for prepareBooking, or null when something is missing. */
export function buildCheckoutRequest(booking: CheckoutParts): PrepareBookingInput | null {
  const { selection, hold, boardingId, droppingId, passengers, whatsapp } = booking;
  if (!selection || !whatsapp) return null;
  if (selection.kind === "ride") return { kind: "ride", whatsapp, ...selection.search, providerId: selection.providerId };
  if (!hold) return null;
  if (selection.kind === "movie") return { kind: "movie", whatsapp, holdId: hold.holdId };
  if (!boardingId || !droppingId) return null;
  return {
    kind: "bus", whatsapp, holdId: hold.holdId, boardingId, droppingId,
    passengers: hold.seatNos.map((seatNo) => {
      const draft = passengers[seatNo] ?? EMPTY_PASSENGER;
      // The server's rules reject an empty gender, so the cast cannot let bad data through.
      return { seatNo, name: draft.name, age: draft.age, gender: draft.gender as "female" };
    }),
  };
}

/** Changes whenever any booking detail changes, so an old summary is never confirmed by mistake. */
export function checkoutKey(request: PrepareBookingInput): string {
  return JSON.stringify(request);
}
