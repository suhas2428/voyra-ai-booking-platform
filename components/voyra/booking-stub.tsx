"use client";

import { formatInr } from "@/lib/domain/money";
import { formatPhone } from "@/lib/domain/phone";
import { formatDateLabel } from "@/lib/domain/time";
import type { BookingData } from "@/lib/store/booking-state";
import { useBookingStore } from "@/lib/store/booking-store";

/** IDs such as "chennai-t-nagar" are readable enough while nothing is chosen yet. */
const readable = (id: string) => id.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

interface Fact { label: string; value: string }

function factsOf({ selection, wishes, seatNos, passengers, whatsapp, prepared }: BookingData): { title: string | null; facts: Fact[] } {
  const { kind, from, to, city, date, count, pickup, drop } = wishes;
  const places = kind === "movie" ? [city] : kind === "ride" ? [pickup, drop].map((id) => (id && city ? id.replace(`${city}-`, "") : id)) : [from, to];
  const searched = places.flatMap((id) => (id ? [readable(id)] : [])).join(" to ");
  const title = selection?.title ?? (searched ? (kind === "movie" ? `Movie in ${searched}` : searched) : null);
  const names = seatNos.flatMap((seatNo) => passengers[seatNo]?.name || []);
  const facts = [
    { label: "Day", value: kind !== "ride" && date ? formatDateLabel(date) : "" },
    { label: seatNos.length > 0 ? "Seats" : "Tickets", value: seatNos.join(", ") || (count && kind !== "ride" ? String(count) : "") },
    { label: "For", value: names.join(", ") },
    { label: "Send to", value: whatsapp ? formatPhone(whatsapp) : "" },
    { label: prepared?.summary.isFareEstimated ? "Estimate" : "Total", value: prepared ? formatInr(prepared.summary.totalInr) : "" },
  ];
  return { title, facts: facts.filter((fact) => fact.value) };
}

/** The booking so far, filling in like a ticket while the traveller talks. */
export function BookingStub() {
  const { title, facts } = factsOf(useBookingStore());
  return (
    <section aria-label="Booking so far" className="on-paper perf-left hidden w-64 shrink-0 self-stretch rounded-r-ticket py-3 pl-6 pr-4 md:block">
      {title ? (
        <>
          <h3 className="board-sm text-[1.15rem]">{title}</h3>
          <dl className="mt-1.5 space-y-0.5 text-[0.95rem]">
            {facts.map(({ label, value }) => <div key={label} className="flex gap-2"><dt className="w-16 shrink-0 text-faded">{label}</dt><dd className="min-w-0 font-bold">{value}</dd></div>)}
          </dl>
        </>
      ) : <p className="text-[0.95rem] text-faded">Your booking fills in here as you talk.</p>}
    </section>
  );
}

/** The same summary in one line, for phones. */
export function BookingLine() {
  const { title, facts } = factsOf(useBookingStore());
  if (!title) return null;
  return (
    <p className="on-paper truncate rounded-ticket px-3 py-1 text-[0.92rem] font-semibold md:hidden">
      {title}{facts.map(({ label, value }) => `, ${label === "Seats" || label === "Tickets" ? `${label.toLowerCase()} ` : ""}${value}`).join("")}
    </p>
  );
}
