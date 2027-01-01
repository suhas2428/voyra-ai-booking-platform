import Link from "next/link";
import { formatRelativeDay, type IsoDate } from "@/lib/domain/time";

interface DateStripProps { dates: IsoDate[]; selected: IsoDate; today: IsoDate; hrefFor: (date: IsoDate) => string }

/** The next 14 days as links, so changing the day keeps every other choice. */
export function DateStrip({ dates, selected, today, hrefFor }: DateStripProps) {
  return (
    <nav aria-label="Travel date" className="-mx-4 overflow-x-auto px-4 py-1 no-scrollbar sm:mx-0 sm:px-1">
      <ul className="flex gap-2">
        {dates.map((date) => (
          <li key={date}>
            <Link href={hrefFor(date)} scroll={false} aria-current={date === selected ? "date" : undefined}
              className={`flex min-h-11 items-center whitespace-nowrap rounded-control px-3.5 font-semibold transition-colors duration-150 ${
                date === selected ? "bg-paper text-ink" : "bg-ink-raised text-paper hover:bg-ink-line"}`}>
              {formatRelativeDay(date, today)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
