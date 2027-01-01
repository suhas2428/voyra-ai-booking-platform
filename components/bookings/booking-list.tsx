import Link from "next/link";
import { BikeIcon, BusIcon, FilmIcon } from "@/components/ui/icons";
import { formatInr } from "@/lib/domain/money";
import { formatDay, formatTime } from "@/lib/domain/time";
import type { Booking } from "@/lib/domain/types";
import { seatsLabel } from "@/lib/domain/seats";

const ICONS = { bus: BusIcon, movie: FilmIcon, ride: BikeIcon };

export function BookingList({ bookings }: { bookings: Booking[] }) {
  return (
    <ul className="space-y-4">
      {bookings.map((booking) => {
        const KindIcon = ICONS[booking.kind];
        const { summary } = booking;
        return (
          <li key={booking.code}>
            <Link href={`/bookings/${booking.code}`} aria-label={`${summary.title}, ${formatDay(summary.startsAt)}, booking ${booking.code}`}
              className={`flex transition-transform duration-200 hover:-translate-y-0.5 ${booking.isUpcoming ? "" : "opacity-75"}`}>
              <div className="on-paper perf-right min-w-0 flex-1 rounded-l-ticket py-4 pl-5 pr-5">
                <p className="board text-[1.6rem]">{summary.title}</p>
                <p className="mt-0.5 font-semibold">{formatDay(summary.from.time)} at {formatTime(summary.from.time)}</p>
                <p className="text-[0.95rem] text-faded">{summary.subtitle}{summary.seats.length > 0 && `. ${seatsLabel(summary.seats.map((s) => s.seatNo))}`}</p>
              </div>
              <div className="on-paper perf-left flex w-28 shrink-0 flex-col justify-between rounded-r-ticket py-4 pl-5 pr-3 sm:w-44">
                <KindIcon className="size-7" />
                <div>
                  <p className="text-[0.88rem] font-semibold tracking-wide">{booking.code}</p>
                  <p className={`font-bold ${booking.status === "cancelled" ? "text-alert" : ""}`}>{booking.status === "cancelled" ? "Cancelled" : formatInr(summary.totalInr)}</p>
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
