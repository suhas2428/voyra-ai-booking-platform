"use server";

import { revalidatePath } from "next/cache";
import type { PreparedBooking, PreparedCancellation, SeatHold } from "@/lib/domain/types";
import {
  confirmBooking, confirmCancellation, prepareBooking, prepareCancellation,
} from "@/lib/services/bookings";
import { toResult, type Result } from "@/lib/services/errors";
import { holdSeats, releaseHold } from "@/lib/services/holds";
import { ensureHolderId, readHolderId, requireCustomer } from "@/lib/services/session";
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
  return toResult(async () => confirmBooking(token, (await requireCustomer()).userId));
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
