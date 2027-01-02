"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { userDb } from "@/lib/db/clients";
import type { PreparedBooking, PreparedCancellation, SeatHold, TicketDelivery } from "@/lib/domain/types";
import {
  confirmBooking, confirmCancellation, getMyBooking, prepareBooking, prepareCancellation,
} from "@/lib/services/bookings";
import { toResult, type Result } from "@/lib/services/errors";
import { holdSeats, releaseHold } from "@/lib/services/holds";
import { ensureHolderId, readHolderId, requireCustomer } from "@/lib/services/session";
import { deliverTicket, getTicketDelivery } from "@/lib/services/ticket-delivery";
import type { HoldSeatsInput, PrepareBookingInput } from "@/lib/validation/schemas";

// Server actions are public endpoints. Each one works out who is calling from
// cookies, and the service validates the input.

export async function holdSeatsAction(input: HoldSeatsInput): Promise<Result<SeatHold>> {
  return toResult(async () => holdSeats(input, await ensureHolderId()));
}

export async function releaseHoldAction(): Promise<Result<null>> {
  return toResult(async () => {
    const holderId = await readHolderId();
    if (holderId) await releaseHold(holderId);
    return null;
  });
}

export async function prepareBookingAction(input: PrepareBookingInput): Promise<Result<PreparedBooking>> {
  return toResult(async () => prepareBooking(input, await requireCustomer()));
}

export async function confirmBookingAction(token: string): Promise<Result<{ code: string }>> {
  return toResult(async () => {
    const { userId } = await requireCustomer();
    const booked = await confirmBooking(token, userId);
    // The traveller sees the ticket at once. The PDF is made and sent after the answer.
    after(() => toResult(() => deliverTicket(booked.code, userId)));
    return booked;
  });
}

/** Lets the ticket page follow a ticket that is on its way. */
export async function ticketDeliveryAction(code: string): Promise<Result<TicketDelivery>> {
  return toResult(async () => {
    const db = await userDb();
    return getTicketDelivery(db, await getMyBooking(db, code));
  });
}

export async function resendTicketAction(code: string): Promise<Result<TicketDelivery>> {
  return toResult(async () => {
    const { userId } = await requireCustomer();
    const db = await userDb();
    const booking = await getMyBooking(db, code);
    await deliverTicket(booking.code, userId);
    return getTicketDelivery(db, booking);
  });
}

export async function prepareCancellationAction(code: string): Promise<Result<PreparedCancellation>> {
  return toResult(async () => prepareCancellation(code, (await requireCustomer()).userId));
}

export async function confirmCancellationAction(token: string): Promise<Result<{ code: string; refundInr: number }>> {
  return toResult(async () => {
    const cancelled = await confirmCancellation(token, (await requireCustomer()).userId);
    revalidatePath("/bookings", "layout");
    return cancelled;
  });
}
