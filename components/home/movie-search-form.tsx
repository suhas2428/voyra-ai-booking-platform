"use client";

import Form from "next/form";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import type { IsoDate } from "@/lib/domain/time";
import type { City, MovieSearch } from "@/lib/domain/types";
import { useBookingStore } from "@/lib/store/booking-store";
import { DayPicker } from "./day-picker";
import { SearchTicket } from "./search-ticket";

export function MovieSearchForm({ cities, today, lastDate }: { cities: City[]; today: IsoDate; lastDate: IsoDate }) {
  const [search, setSearch] = useState<MovieSearch>({ city: "chennai", date: today });
  const saveSearch = useBookingStore((s) => s.setMovieSearch);
  return (
    <Form action="/movies" onSubmit={() => saveSearch(search)}>
      <SearchTicket stub={<Button type="submit" className="w-full">Find movies</Button>}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Field id="movie-city" label="City">
            <select id="movie-city" name="city" required value={search.city} className="field" onChange={(event) => setSearch({ ...search, city: event.target.value })}>
              {cities.map((city) => <option key={city.id} value={city.id}>{city.name} {city.nameTa}</option>)}
            </select>
          </Field>
          <DayPicker id="movie-date" label="Date" value={search.date} today={today} lastDate={lastDate} onChange={(date) => setSearch({ ...search, date })} />
        </div>
      </SearchTicket>
    </Form>
  );
}
