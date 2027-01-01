"use client";

import Form from "next/form";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SwapIcon } from "@/components/ui/icons";
import type { IsoDate } from "@/lib/domain/time";
import type { BusSearch, City } from "@/lib/domain/types";
import { useBookingStore } from "@/lib/store/booking-store";
import { DayPicker } from "./day-picker";
import { SearchTicket } from "./search-ticket";

interface BusSearchFormProps { cities: City[]; today: IsoDate; lastDate: IsoDate; initial?: BusSearch }

export function BusSearchForm({ cities, today, lastDate, initial }: BusSearchFormProps) {
  const [search, setSearch] = useState<BusSearch>(initial ?? { from: "chennai", to: "madurai", date: today });
  const saveSearch = useBookingStore((s) => s.setBusSearch);

  const citySelect = (key: "from" | "to", label: string, other: string) => (
    <Field id={`bus-${key}`} label={label} className="min-w-0 flex-1">
      <select id={`bus-${key}`} name={key} required value={search[key]} className="field"
        onChange={(event) => setSearch({ ...search, [key]: event.target.value })}>
        {cities.map((city) => <option key={city.id} value={city.id} disabled={city.id === other}>{city.name} {city.nameTa}</option>)}
      </select>
    </Field>
  );

  return (
    <Form action="/bus" onSubmit={() => saveSearch(search)}>
      <SearchTicket stub={<Button type="submit" className="w-full">Search buses</Button>}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-2">
            {citySelect("from", "From", search.to)}
            <button type="button" aria-label="Swap the two cities" onClick={() => setSearch({ ...search, from: search.to, to: search.from })}
              className="absolute right-0 top-[4.4rem] z-10 grid size-11 shrink-0 place-items-center rounded-control bg-paper-deep transition-transform duration-150 hover:bg-paper-line active:scale-90 sm:static sm:h-12">
              <SwapIcon className="sm:rotate-90" />
            </button>
            {citySelect("to", "To", search.from)}
          </div>
          <DayPicker id="bus-date" label="Date" value={search.date} today={today} lastDate={lastDate} onChange={(date) => setSearch({ ...search, date })} />
        </div>
      </SearchTicket>
    </Form>
  );
}
