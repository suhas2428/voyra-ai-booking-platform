import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { StarIcon } from "@/components/ui/icons";
import { formatInr } from "@/lib/domain/money";
import { formatDay, formatDuration, formatTime, istDateOf } from "@/lib/domain/time";
import type { BusResult } from "@/lib/domain/types";

const FEW_SEATS = 6;

export function BusTicketCard({ bus }: { bus: BusResult }) {
  const arrivesAnotherDay = istDateOf(new Date(bus.arrivesAt)) !== istDateOf(new Date(bus.departsAt));
  const isFull = bus.seatsLeft === 0;
  return (
    <article className="flex flex-col sm:flex-row" aria-label={`${bus.operator}, leaves ${formatTime(bus.departsAt)}`}>
      <div className="on-paper perf-bottom flex-1 rounded-t-ticket px-5 pb-5 pt-4 sm:perf-right sm:rounded-l-ticket sm:rounded-tr-none">
        <div className="flex items-baseline gap-2 sm:gap-3">
          <p className="board whitespace-nowrap text-[2rem] sm:text-[2.1rem]">{formatTime(bus.departsAt)}</p>
          <p className="flex-1 border-t-2 border-dotted border-paper-line text-center text-[0.92rem] text-faded">
            <span className="relative -top-3 whitespace-nowrap bg-paper sm:px-2">{formatDuration(bus.durationMin)}</span>
          </p>
          <p className="board whitespace-nowrap text-[1.35rem] sm:text-[1.5rem]">{formatTime(bus.arrivesAt)}</p>
        </div>
        {arrivesAnotherDay && <p className="-mt-1 text-right text-[0.88rem] text-faded">{formatDay(bus.arrivesAt)}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="board-sm text-[1.25rem]">{bus.operator}</h2>
          <span className="flex items-center gap-1 text-[0.95rem] font-bold"><StarIcon className="size-4" /><span className="sr-only">Rated</span>{bus.rating.toFixed(1)}</span>
        </div>
        <p className="mt-0.5 text-[0.98rem]">{bus.busType}</p>
        <p className="text-[0.92rem] text-faded">{bus.amenities.join(", ")}</p>
      </div>
      <div className="on-paper perf-top flex items-center justify-between gap-3 rounded-b-ticket px-5 pb-4 pt-5 sm:perf-left sm:w-52 sm:flex-col sm:items-stretch sm:justify-center sm:rounded-r-ticket sm:rounded-bl-none sm:py-4">
        <div>
          <p className="text-[0.92rem] text-faded">From</p>
          <p className="board text-[2rem]">{formatInr(bus.fromPriceInr)}</p>
          <p className={`text-[0.95rem] font-semibold ${bus.seatsLeft <= FEW_SEATS ? "text-alert" : "text-faded"}`}>
            {isFull ? "Sold out" : bus.seatsLeft <= FEW_SEATS ? `Only ${bus.seatsLeft} left` : `${bus.seatsLeft} seats left`}
          </p>
        </div>
        {!isFull && <Link href={`/bus/${bus.id}`} className={buttonClass("primary")}>Choose seats</Link>}
      </div>
    </article>
  );
}
