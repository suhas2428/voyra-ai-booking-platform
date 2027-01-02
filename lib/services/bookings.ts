import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { adminDb, type Db } from "@/lib/db/clients";
import type { Database, Json } from "@/lib/db/database.types";
import { quoteRefund } from "@/lib/domain/refunds";
import type { Booking, BookingSummary, PreparedBooking, PreparedCancellation } from "@/lib/domain/types";
import {
  bookingCodeSchema, confirmTokenSchema, prepareBookingSchema, validate, type PrepareBookingInput,
} from "@/lib/validation/schemas";
import { AppError, fromDatabase } from "./errors";
import { getActiveHold, summariseBus, summariseMovie, summariseRide, summarySchema } from "./summaries";

const TOKEN_LIFETIME_MS = 5 * 60_000;

/** Who is asking. Built on the server from the session and the hold cookie. */
export interface Customer { userId: string; name: string; holderId: string }

type IntentInsert = Database["public"]["Tables"]["booking_intents"]["Insert"];

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Saves what the user is about to confirm and returns the one-time token for it. */
async function createIntent(intent: Omit<IntentInsert, "token_hash">): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const db = adminDb();
  // A newer summary replaces older ones, so only the latest token can be used.
  const cleared = await db.from("booking_intents").delete()
    .eq("user_id", intent.user_id).eq("action", intent.action).is("used_at", null);
  if (cleared.error) throw fromDatabase(cleared.error);
  const { error } = await db.from("booking_intents").insert({ ...intent, token_hash: hashToken(token) });
  if (error) throw fromDatabase(error);
  return token;
}

// ------------------------------------------------------------------ booking

/** Step 1 of 2: checks everything, prices it, and returns a summary with a token. Books nothing. */
export async function prepareBooking(input: PrepareBookingInput, customer: Customer): Promise<PreparedBooking> {
  const request = validate(prepareBookingSchema, input);
  let summary: BookingSummary;
  let holdId: string | null = null;
  let expiresAtMs = Date.now() + TOKEN_LIFETIME_MS;

  if (request.kind === "ride") {
    summary = await summariseRide(request, customer.name);
  } else {
    const hold = await getActiveHold(request.holdId, customer.holderId);
    holdId = request.holdId;
    expiresAtMs = Math.min(expiresAtMs, Date.parse(hold.expiresAt));
    summary = request.kind === "bus"
      ? await summariseBus(request, hold, customer.holderId, customer.name)
      : await summariseMovie(hold, customer.holderId, customer.name);
  }

  summary = { ...summary, whatsapp: request.whatsapp };

  const expiresAt = new Date(expiresAtMs).toISOString();
  const token = await createIntent({
    user_id: customer.userId, action: "book", kind: request.kind, hold_id: holdId,
    amount_inr: summary.totalInr, summary: summary as unknown as NonNullable<Json>, expires_at: expiresAt,
  });
  return { token, expiresAt, serverNow: new Date().toISOString(), summary };
}

/** Step 2 of 2: books what was prepared. Repeating it returns the same booking. */
export async function confirmBooking(token: string, userId: string): Promise<{ code: string }> {
  const validToken = validateToken(token);
  const { data, error } = await adminDb().rpc("confirm_booking", {
    p_token_hash: hashToken(validToken), p_user_id: userId,
  });
  if (error) throw fromDatabase(error);
  const booking = data[0];
  if (!booking) throw new AppError("UNKNOWN");
  return { code: booking.booking_code };
}

function validateToken(token: string): string {
  const parsed = confirmTokenSchema.safeParse(token);
  if (!parsed.success) throw new AppError("TOKEN_INVALID");
  return parsed.data;
}

// ------------------------------------------------------------- cancellation

export async function prepareCancellation(code: string, userId: string): Promise<PreparedCancellation> {
  const validCode = validate(bookingCodeSchema, code);
  const { data: booking, error } = await adminDb().from("bookings")
    .select("id, kind, status, total_inr, starts_at, summary")
    .eq("code", validCode).eq("user_id", userId).maybeSingle();
  if (error) throw fromDatabase(error);
  if (!booking) throw new AppError("NOT_FOUND");
  if (booking.status === "cancelled") throw new AppError("ALREADY_CANCELLED");
  const now = new Date();
  if (Date.parse(booking.starts_at) <= now.getTime()) throw new AppError("DEPARTED");

  const refund = quoteRefund(booking.kind, booking.total_inr, new Date(booking.starts_at), now);
  const expiresAt = new Date(now.getTime() + TOKEN_LIFETIME_MS).toISOString();
  const token = await createIntent({
    user_id: userId, action: "cancel", kind: booking.kind, booking_id: booking.id,
    amount_inr: refund.refundInr, summary: booking.summary, expires_at: expiresAt,
  });
  return {
    token, expiresAt, serverNow: now.toISOString(), code: validCode,
    refundInr: refund.refundInr, refundPercent: refund.percent, refundReason: refund.reason,
  };
}

export async function confirmCancellation(token: string, userId: string): Promise<{ code: string; refundInr: number }> {
  const validToken = validateToken(token);
  const { data, error } = await adminDb().rpc("confirm_cancellation", {
    p_token_hash: hashToken(validToken), p_user_id: userId,
  });
  if (error) throw fromDatabase(error);
  const cancelled = data[0];
  if (!cancelled) throw new AppError("UNKNOWN");
  return { code: cancelled.booking_code, refundInr: cancelled.refund_inr };
}

// ------------------------------------------------------------------ reading

/** A ticket link stops working this long after the trip or the show. */
const LINK_LIFETIME_MS = 24 * 60 * 60_000;

const BOOKING_COLUMNS = "code, kind, status, starts_at, refund_inr, created_at, summary" as const;
type BookingRow = Pick<
  Database["public"]["Tables"]["bookings"]["Row"],
  "code" | "kind" | "status" | "starts_at" | "refund_inr" | "created_at" | "summary"
>;

function toBooking(row: BookingRow): Booking {
  return {
    code: row.code,
    kind: row.kind,
    status: row.status,
    createdAt: row.created_at,
    refundInr: row.refund_inr,
    isUpcoming: row.status === "confirmed" && Date.parse(row.starts_at) > Date.now(),
    summary: summarySchema.parse(row.summary),
  };
}

/** Takes the signed-in user's own client, so row level security picks the rows. Newest first. */
export async function getMyBookings(db: Db): Promise<Booking[]> {
  const { data, error } = await db.from("bookings").select(BOOKING_COLUMNS)
    .order("created_at", { ascending: false }).limit(100);
  if (error) throw fromDatabase(error);
  return data.map(toBooking);
}

export async function getMyBooking(db: Db, code: string): Promise<Booking> {
  const { data, error } = await db.from("bookings").select(BOOKING_COLUMNS)
    .eq("code", validate(bookingCodeSchema, code)).maybeSingle();
  if (error) throw fromDatabase(error);
  if (!data) throw new AppError("NOT_FOUND");
  return toBooking(data);
}

/** Skips row level security. Call it only after checking that the caller may see this booking. */
export async function getBookingByCode(code: string): Promise<Booking> {
  return getMyBooking(adminDb(), code);
}

/** For the signed link in the WhatsApp message. The caller has already checked the signature. */
export async function getSharedBooking(code: string): Promise<Booking> {
  const booking = await getBookingByCode(code);
  if (Date.parse(booking.summary.endsAt) + LINK_LIFETIME_MS < Date.now()) throw new AppError("NOT_FOUND");
  return booking;
}
