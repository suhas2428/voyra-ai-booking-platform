import Link from "next/link";
import { formatInr } from "@/lib/domain/money";
import { formatTime } from "@/lib/domain/time";
import { VoyraPick } from "@/components/voyra/voyra-pick";
import type { TheatreShowtimes } from "@/lib/domain/types";

const FILLING_FAST_SHARE = 0.25;

export function Showtimes({ theatres }: { theatres: TheatreShowtimes[] }) {
  return (
    <ul className="space-y-4">
      {theatres.map((theatre) => (
        <li key={theatre.theatreId} className="on-paper perf-bottom rounded-ticket px-5 pb-7 pt-5 sm:px-7">
          <h2 className="board-sm text-[1.45rem]">{theatre.name}</h2>
          <p className="text-faded">{theatre.area}. {theatre.features.join(", ")}</p>
          <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
            {theatre.shows.map((show) => {
              const isFull = show.seatsLeft === 0;
              const isFilling = show.seatsLeft <= show.totalSeats * FILLING_FAST_SHARE;
              const details = (
                <>
                  <span className="board block text-[1.5rem]">{formatTime(show.startsAt)}</span>
                  <span className="block text-[0.9rem]">{show.screenName}, from {formatInr(show.fromPriceInr)}</span>
                  <span className={`block text-[0.9rem] font-semibold ${isFilling ? "text-alert" : "text-faded"}`}>{isFull ? "Sold out" : isFilling ? `Only ${show.seatsLeft} left` : `${show.seatsLeft} seats left`}</span>
                </>
              );
              return (
                <li key={show.id} className="sm:w-52"><VoyraPick id={show.id} className="h-full">
                  {isFull
                    ? <div className="h-full rounded-control border-[1.5px] border-dashed border-paper-line px-3.5 py-2.5 opacity-70">{details}</div>
                    : <Link href={`/shows/${show.id}`} className="block h-full rounded-control border-[1.5px] border-ink px-3.5 py-2.5 transition-colors duration-150 hover:bg-amber">{details}</Link>}
                </VoyraPick></li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}
