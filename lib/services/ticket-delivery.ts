import "server-only";
import { adminDb, type Db } from "@/lib/db/clients";
import { formatDay, formatTime } from "@/lib/domain/time";
import type { Booking, TicketDelivery } from "@/lib/domain/types";
import { whatsAppSettings } from "@/lib/env";
import { ticketPdfUrl } from "@/lib/tickets/link";
import { createTicketPdf, ticketFileName } from "@/lib/tickets/pdf";
import { getBookingByCode } from "./bookings";
import { fromDatabase } from "./errors";
import { sendTicketMessage, WhatsAppError, type WhatsAppFailure } from "./whatsapp";

const MAX_ATTEMPTS = 3;
const SENDING_LIMIT_MS = 60_000;

const FAILURE_MESSAGES: Record<WhatsAppFailure, string> = {
  not_on_test_list: "VOYRA's WhatsApp is in test mode and this number is not on its list yet.",
  busy: "WhatsApp is busy right now.",
  unavailable: "WhatsApp did not accept the ticket this time.",
};
const isFailure = (value: string | null): value is WhatsAppFailure => value !== null && Object.hasOwn(FAILURE_MESSAGES, value);

const whenOf = (booking: Booking) => `${formatDay(booking.summary.startsAt)}, ${formatTime(booking.summary.startsAt)}`;

/** Opens WhatsApp with the message already typed. The traveller only taps send. */
function chatUrl(booking: Booking): string {
  const { code, summary } = booking;
  const text = [
    `VOYRA demo ticket ${code}`, summary.title, whenOf(booking),
    ...(summary.seats.length > 0 ? [`Seats: ${summary.seats.map((seat) => seat.seatNo).join(", ")}`] : []),
    "", `PDF ticket: ${ticketPdfUrl(code)}`,
  ].join("\n");
  return `https://wa.me/${(summary.whatsapp ?? "").replace("+", "")}?text=${encodeURIComponent(text)}`;
}

/**
 * Sends the PDF to the number in the booking. Safe to call twice: the database
 * lets only one caller send. A failure never affects the booking itself.
 */
export async function deliverTicket(code: string, userId: string): Promise<void> {
  const settings = whatsAppSettings();
  if (!settings) return;
  const db = adminDb();
  const { data, error } = await db.rpc("claim_ticket_delivery", { p_code: code, p_user_id: userId });
  if (error) throw fromDatabase(error);
  const claim = data[0];
  if (!claim) return;

  const save = async (result: { status: "sent"; message_id: string } | { status: "failed"; failure: WhatsAppFailure }) => {
    const saved = await db.from("ticket_deliveries").update({ ...result, updated_at: new Date().toISOString() }).eq("booking_id", claim.booking_id);
    if (saved.error) throw fromDatabase(saved.error);
  };
  try {
    const booking = await getBookingByCode(code);
    const messageId = await sendTicketMessage(settings, {
      to: claim.phone, pdf: await createTicketPdf(booking), fileName: ticketFileName(code),
      values: [booking.summary.bookedBy, booking.summary.title, whenOf(booking), code],
    });
    await save({ status: "sent", message_id: messageId });
  } catch (problem) {
    // The log names the reason but never the phone number.
    console.error("[whatsapp]", code, problem instanceof Error ? problem.message : "Unknown problem");
    await save({ status: "failed", failure: problem instanceof WhatsAppError ? problem.reason : "unavailable" });
  }
}

/** What the ticket page shows. The client is the traveller's own, so row level security applies. */
export async function getTicketDelivery(db: Db, booking: Booking): Promise<TicketDelivery> {
  const base = { phone: booking.summary.whatsapp ?? null, chatUrl: chatUrl(booking), message: null, canRetry: false };
  if (!whatsAppSettings() || !base.phone || booking.status === "cancelled") return { ...base, status: "manual" };

  const { data, error } = await db.from("ticket_deliveries")
    .select("status, failure, attempts, updated_at, bookings!inner(code)").eq("bookings.code", booking.code).maybeSingle();
  if (error) throw fromDatabase(error);
  const isRecent = (time: string) => Date.now() - Date.parse(time) < SENDING_LIMIT_MS;
  // Sending starts just after the booking, so for a moment there is no row yet.
  if (!data) return { ...base, status: isRecent(booking.createdAt) ? "sending" : "manual" };
  if (data.status === "sent") return { ...base, status: "sent" };
  if (data.status === "sending" && isRecent(data.updated_at)) return { ...base, status: "sending" };
  return {
    ...base, status: "failed", canRetry: data.attempts < MAX_ATTEMPTS,
    message: FAILURE_MESSAGES[isFailure(data.failure) ? data.failure : "unavailable"],
  };
}
