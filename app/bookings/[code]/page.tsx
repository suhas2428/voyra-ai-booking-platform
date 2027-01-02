import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TicketDelivery } from "@/components/bookings/ticket-delivery";
import { CancelBooking } from "@/components/bookings/cancel-booking";
import { PrintedTicket } from "@/components/ticket/printed-ticket";
import { QrCode } from "@/components/ticket/qr-code";
import { PriceLines, TicketBody } from "@/components/ticket/ticket";
import { LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { userDb } from "@/lib/db/clients";
import { formatInr } from "@/lib/domain/money";
import { getMyBooking } from "@/lib/services/bookings";
import { toResult } from "@/lib/services/errors";
import { getCurrentUser } from "@/lib/services/session";
import { getTicketDelivery } from "@/lib/services/ticket-delivery";

export const metadata: Metadata = { title: "Your ticket" };

export default async function TicketPage({ params, searchParams }: PageProps<"/bookings/[code]">) {
  const [{ code }, query] = await Promise.all([params, searchParams]);
  if (!(await getCurrentUser())) redirect(`/login?next=/bookings/${encodeURIComponent(code)}`);
  const result = await toResult(async () => {
    const db = await userDb();
    const booking = await getMyBooking(db, code);
    return { booking, delivery: await getTicketDelivery(db, booking) };
  });
  if (!result.ok) {
    return (
      <PageShell>
        <PageHeading title="Ticket not found" />
        <Notice tone="error" title="There is no booking with this ID in your account" actions={<LinkButton href="/bookings" variant="ink">My bookings</LinkButton>} />
      </PageShell>
    );
  }
  const { booking, delivery } = result.data;
  const { summary } = booking;
  const isNew = query.new === "1";
  const isCancelled = booking.status === "cancelled";
  return (
    <PageShell>
      <PageHeading title={isCancelled ? "Cancelled ticket" : isNew ? "You are booked" : "Your ticket"}>
        {isCancelled ? `This booking is cancelled. Demo refund: ${formatInr(booking.refundInr ?? 0)}.` : isNew ? `Booking ID ${booking.code}. You can find it any time in My bookings.` : null}
      </PageHeading>
      <div className={isCancelled ? "opacity-70" : undefined}>
        <PrintedTicket isNew={isNew}
          body={<><TicketBody summary={summary} /><p className="mt-4 text-[0.95rem] text-faded">Booked by {summary.bookedBy}. Demo ticket, not valid for travel or entry.</p></>}
          stub={
            <div className="flex h-full flex-col gap-4">
              {isCancelled ? <p className="board w-fit -rotate-3 border-4 border-alert px-3 py-1 text-[1.8rem] text-alert">Cancelled</p>
                : <QrCode text={`VOYRA DEMO TICKET ${booking.code}`} label={`QR code for booking ${booking.code}`} />}
              <div><p className="text-[0.95rem] text-faded">Booking ID</p><p className="board text-[2rem] tracking-wide" data-testid="booking-code">{booking.code}</p></div>
              <div className="mt-auto"><PriceLines summary={summary} /></div>
            </div>
          } />
      </div>
      <TicketDelivery key={booking.status} code={booking.code} initial={delivery} isCancelled={isCancelled} />
      {booking.isUpcoming && <CancelBooking code={booking.code} />}
      <div className="mt-8"><LinkButton href="/bookings" variant="quiet">All my bookings</LinkButton></div>
    </PageShell>
  );
}
