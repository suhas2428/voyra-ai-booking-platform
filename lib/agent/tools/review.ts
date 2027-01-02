import "server-only";
import { z } from "zod";
import type { BookingSummary } from "@/lib/domain/types";
import * as bookings from "@/lib/services/bookings";
import { listPlaces } from "@/lib/services/catalogue";
import { AppError } from "@/lib/services/errors";
import { buildCheckoutRequest, checkoutKey } from "@/lib/store/checkout-request";
import { localEndMs } from "@/lib/store/booking-state";
import type { TurnContext } from "../context";
import { bookingReadBack, cancellationReadBack } from "../read-back";
import { defineTool } from "./define";
import { rideApp } from "./search";
import { missingDetails } from "./seats";

/** The login page opens by itself; the turn ends with a request to log in. */
async function requireLogin(turn: TurnContext, path: string, resume: "review" | "repeat"): Promise<bookings.Customer> {
  try {
    return await turn.caller.customer();
  } catch (error) {
    if (error instanceof AppError && error.code === "LOGIN_REQUIRED") {
      turn.needsLogin = true;
      turn.emit({ type: "login", path, resume });
    }
    throw error;
  }
}

/** What the AI may know. The confirmation token is left out on purpose. */
function toFacts(summary: BookingSummary) {
  return {
    title: summary.title, detail: summary.subtitle, starts_at: summary.startsAt,
    seats: summary.seats.map((seat) => ({ seat: seat.seatNo, name: seat.passenger?.name })), total_inr: summary.totalInr,
  };
}

/** The app listens for the number itself, so no tool takes one. */
export const NEED_WHATSAPP = "Ask which WhatsApp number should get the PDF ticket.";

async function review(turn: TurnContext) {
  const { booking } = turn;
  if (booking.selection?.kind === "bus" && booking.hold) {
    const missing = missingDetails(booking);
    if (missing.length > 0) {
      throw new AppError("INVALID_INPUT", `Still needed: ${missing.map((m) => `${m.fields.join(", ")} of passenger ${m.number}`).join("; ")}.`);
    }
  }
  const isHoldCurrent = booking.selection?.kind === "ride" || booking.hold?.seatNos.join() === booking.seatNos.join();
  if (booking.selection && isHoldCurrent && !booking.whatsapp) throw new AppError("INVALID_INPUT", NEED_WHATSAPP);
  const request = isHoldCurrent ? buildCheckoutRequest(booking) : null;
  if (!request) throw new AppError("INVALID_INPUT", "Choose and hold seats first, or choose a ride app.");

  const customer = await requireLogin(turn, "/login?next=/checkout", "review");
  const prepared = await bookings.prepareBooking(request, customer);
  turn.emit({ type: "prepared", prepared, requestKey: checkoutKey(request) }, { type: "navigate", path: "/checkout" });
  turn.pending = { kind: "book", token: prepared.token, endsAtMs: localEndMs(prepared) };
  turn.readBack = bookingReadBack(prepared.summary);
  return { status: "The app is now reading the summary aloud and waiting for a clear yes. Nothing is booked yet.", ...toFacts(prepared.summary) };
}

export const prepareBooking = defineTool({
  place: "server",
  description: "Call when everything is chosen. Prices the booking, opens the review and makes the app ask the traveller for a yes. It does not book. For a bike ride, give ride_app after compareRides.",
  input: z.object({ ride_app: rideApp.optional() }),
  run: async ({ ride_app }, turn) => {
    const { rideSearch } = turn.booking;
    if (ride_app) {
      if (!rideSearch) throw new AppError("INVALID_INPUT", "Compare rides first.");
      const places = await listPlaces();
      const nameOf = (id: string) => places.find((place) => place.id === id)?.name ?? id;
      turn.emit({
        type: "select",
        selection: { kind: "ride", search: rideSearch, providerId: ride_app, title: `${nameOf(rideSearch.pickup)} to ${nameOf(rideSearch.drop)}` },
      }, { type: "highlight", ids: [ride_app] });
    }
    return review(turn);
  },
});

export const showReview = defineTool({
  place: "screen",
  description: "Open the review screen again and repeat the question, for example after the traveller asked something else.",
  input: z.object({}),
  run: (_input, turn) => review(turn),
});

export const prepareCancellation = defineTool({
  place: "server",
  description: "Work out the refund and make the app ask the traveller for a yes before cancelling. Leave booking_id out for the latest booking. It does not cancel.",
  input: z.object({ booking_id: z.string().optional() }),
  run: async ({ booking_id }, turn) => {
    const customer = await requireLogin(turn, "/login?next=/bookings", "repeat");
    const mine = await bookings.getMyBookings(await turn.caller.db());
    const wanted = booking_id?.trim().toUpperCase();
    const booking = mine.find((b) => (wanted ? b.code === wanted : b.isUpcoming));
    if (!booking) {
      throw new AppError("NOT_FOUND", wanted ? `There is no booking ${wanted} in your account.` : "You have no upcoming booking to cancel.");
    }
    const prepared = await bookings.prepareCancellation(booking.code, customer.userId);
    turn.emit({ type: "navigate", path: `/bookings/${booking.code}` });
    turn.pending = { kind: "cancel", token: prepared.token, endsAtMs: localEndMs(prepared), code: booking.code };
    turn.readBack = cancellationReadBack(booking.summary, booking.code, prepared.refundInr);
    return {
      status: "The app is now reading this aloud and waiting for a clear yes. Nothing is cancelled yet.",
      booking_id: booking.code, refund_inr: prepared.refundInr, refund_rule: prepared.refundReason, ...toFacts(booking.summary),
    };
  },
});
