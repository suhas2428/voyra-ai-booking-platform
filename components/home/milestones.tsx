import Link from "next/link";
import type { IsoDate } from "@/lib/domain/time";
import { formatDuration } from "@/lib/domain/time";
import type { PopularRoute } from "@/lib/domain/types";

/** Popular routes as the kilometre stones that stand beside Indian highways. */
export function Milestones({ routes, date }: { routes: PopularRoute[]; date: IsoDate }) {
  return (
    <section aria-labelledby="popular-routes" className="mx-auto max-w-6xl px-4 pt-14">
      <h2 id="popular-routes" className="board text-[2.3rem]">How far from Chennai?</h2>
      <p className="mt-1 text-mist">Pick a stone to see tonight&apos;s buses.</p>
      <ul className="-mx-4 mt-6 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-0 pt-2 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 lg:grid-cols-7">
        {routes.map((route) => (
          <li key={route.id} className="w-36 shrink-0 snap-start sm:w-auto">
            <Link href={`/bus?from=${route.from.id}&to=${route.to.id}&date=${date}`}
              className="group block overflow-hidden rounded-t-[4.5rem] bg-paper text-center text-ink transition-transform duration-200 hover:-translate-y-1.5">
              <span className={`grid h-22 place-items-end justify-center bg-amber px-1 pb-3 board ${route.to.nameTa.length > 11 ? "text-[1rem]" : "text-[1.45rem]"}`} lang="ta">{route.to.nameTa}</span>
              <span className="block px-1 pt-3 font-semibold">{route.to.name}</span>
              <span className="block pt-1 board text-[2.6rem]">{route.distanceKm}</span>
              <span className="block pb-4 text-[0.92rem] text-faded">km, {formatDuration(route.durationMin)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="h-2 rounded-full bg-ink-line" />
    </section>
  );
}
