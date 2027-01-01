"use client";

import {
  countActiveFilters, DEFAULT_BUS_FILTERS, DEPARTURE_SLOTS, type BusFilters, type BusSort, type DepartureSlot,
} from "@/lib/domain/bus-filters";

const SORTS: Record<BusSort, string> = { departure: "Earliest departure", price: "Lowest price", duration: "Shortest trip", rating: "Best rated" };
const SLOT_KEYS = Object.keys(DEPARTURE_SLOTS) as DepartureSlot[];

function Chip({ pressed, onClick, children, title }: { pressed: boolean; onClick: () => void; children: string; title?: string }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} title={title}
      className={`min-h-11 whitespace-nowrap rounded-control border-[1.5px] px-3.5 text-[0.98rem] font-semibold transition-colors duration-150 ${
        pressed ? "border-amber bg-amber text-ink" : "border-ink-line text-paper hover:border-mist"}`}>
      {children}
    </button>
  );
}

interface BusFilterBarProps { filters: BusFilters; onChange: (filters: Partial<BusFilters>) => void; shown: number; total: number }

export function BusFilterBar({ filters, onChange, shown, total }: BusFilterBarProps) {
  const toggleSlot = (slot: DepartureSlot) => onChange({
    slots: filters.slots.includes(slot) ? filters.slots.filter((s) => s !== slot) : [...filters.slots, slot],
  });
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Filter buses" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip pressed={filters.ac} onClick={() => onChange({ ac: !filters.ac })}>AC</Chip>
        <Chip pressed={filters.sleeper} onClick={() => onChange({ sleeper: !filters.sleeper })}>Sleeper</Chip>
        <Chip pressed={filters.seater} onClick={() => onChange({ seater: !filters.seater })}>Seater</Chip>
        {SLOT_KEYS.map((slot) => (
          <Chip key={slot} pressed={filters.slots.includes(slot)} title={DEPARTURE_SLOTS[slot].hours} onClick={() => toggleSlot(slot)}>{DEPARTURE_SLOTS[slot].label}</Chip>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-mist">
          {shown === total ? `${total} buses` : `${shown} of ${total} buses`}
          {countActiveFilters(filters) > 0 && (
            <button type="button" onClick={() => onChange({ ...DEFAULT_BUS_FILTERS, sort: filters.sort })} className="ml-3 min-h-11 font-semibold text-paper underline underline-offset-4">Clear filters</button>
          )}
        </p>
        <label className="flex items-center gap-2 text-[0.98rem]">
          <span>Sort by</span>
          <span className="on-paper rounded-control">
            <select value={filters.sort} onChange={(event) => onChange({ sort: event.target.value as BusSort })} className="field !min-h-11 !w-auto">
              {(Object.keys(SORTS) as BusSort[]).map((sort) => <option key={sort} value={sort}>{SORTS[sort]}</option>)}
            </select>
          </span>
        </label>
      </div>
    </div>
  );
}
