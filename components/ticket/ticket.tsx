import type { ReactNode } from "react";
import { formatInr } from "@/lib/domain/money";
import { seatCategoryLabel } from "@/lib/domain/seats";
import { formatDay, formatTime } from "@/lib/domain/time";
import type { BookingSummary } from "@/lib/domain/types";

function Stop({ place, alignRight = false }: { place: NonNullable<BookingSummary["to"]>; alignRight?: boolean }) {
  return (
    <div className={`min-w-0 flex-1 ${alignRight ? "sm:text-right" : ""}`}>
      <p className="board text-[1.9rem]">{formatTime(place.time)}</p>
      <p className="text-[0.95rem] font-semibold">{formatDay(place.time)}</p>
      <p className="mt-1 font-bold">{place.label}</p>
      <p className="text-[0.95rem] text-faded">{place.detail}</p>
    </div>
  );
}

/** The large part of the ticket. The review screen and the final ticket share it. */
export function TicketBody({ summary, headingLevel: Heading = "h2" }: { summary: BookingSummary; headingLevel?: "h1" | "h2" }) {
  return (
    <>
      <Heading className="board text-[clamp(2rem,7vw,3rem)]">{summary.title}</Heading>
      <p className="mt-1 text-[1.05rem]">{summary.subtitle}</p>
      <div className="mt-5 flex flex-col gap-4 border-y-2 border-dotted border-paper-line py-4 sm:flex-row sm:gap-8">
        <Stop place={summary.from} />
        {summary.to && <Stop place={summary.to} alignRight />}
      </div>
      {summary.seats.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {summary.seats.map((seat) => (
            <li key={seat.seatNo} className="flex items-baseline gap-3">
              <span className="board w-12 shrink-0 text-[1.35rem]">{seat.seatNo}</span>
              <span className="min-w-0 flex-1">
                {seat.passenger ? <><span className="font-semibold">{seat.passenger.name}</span>, {seat.passenger.age}, {seat.passenger.gender}</> : seatCategoryLabel(seat.category)}
              </span>
              <span className="font-semibold">{formatInr(seat.priceInr)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function PriceLines({ summary }: { summary: BookingSummary }) {
  return (
    <dl className="text-[1rem]">
      {!summary.isFareEstimated && (
        <>
          <div className="flex justify-between"><dt className="text-faded">Tickets</dt><dd>{formatInr(summary.subtotalInr)}</dd></div>
          <div className="flex justify-between"><dt className="text-faded">Booking fee</dt><dd>{formatInr(summary.feeInr)}</dd></div>
        </>
      )}
      <div className="mt-1 flex items-baseline justify-between gap-3 border-t-2 border-ink pt-1.5">
        <dt className="font-bold">{summary.isFareEstimated ? "Estimated fare" : "Total"}</dt>
        <dd className="board text-[2rem]">{formatInr(summary.totalInr)}</dd>
      </div>
    </dl>
  );
}

export function TicketHalves({ body, stub }: { body: ReactNode; stub: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row">
      <div className="on-paper perf-bottom flex-1 rounded-t-ticket px-5 pb-7 pt-6 sm:px-8 md:perf-right md:rounded-l-ticket">{body}</div>
      <div className="on-paper perf-top rounded-b-ticket px-5 pb-6 pt-7 sm:px-7 md:perf-left md:w-72 md:rounded-r-ticket md:pt-6">{stub}</div>
    </div>
  );
}
