"use client";

import Form from "next/form";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import type { IsoDate } from "@/lib/domain/time";
import type { City, Place, RideSearch } from "@/lib/domain/types";
import { useBookingStore } from "@/lib/store/booking-store";
import { SearchTicket } from "./search-ticket";

interface BikeSearchFormProps { cities: City[]; places: Place[]; today: IsoDate; lastDate: IsoDate; initial?: RideSearch }

function firstTwoPlaces(places: Place[], city: string): Pick<RideSearch, "pickup" | "drop"> {
  const [first, second] = places.filter((place) => place.cityId === city);
  return { pickup: first?.id ?? "", drop: second?.id ?? "" };
}

export function BikeSearchForm({ cities, places, today, lastDate, initial }: BikeSearchFormProps) {
  const [search, setSearch] = useState<RideSearch>(
    initial ?? { city: "chennai", pickup: "chennai-t-nagar", drop: "chennai-guindy", when: "now" });
  const saveSearch = useBookingStore((s) => s.setRideSearch);
  const isLater = search.when !== "now";
  const cityPlaces = places.filter((place) => place.cityId === search.city);

  const placeSelect = (key: "pickup" | "drop", label: string, other: string) => (
    <Field id={`ride-${key}`} label={label}>
      <select id={`ride-${key}`} name={key} required value={search[key]} className="field"
        onChange={(event) => setSearch({ ...search, [key]: event.target.value })}>
        {cityPlaces.map((place) => <option key={place.id} value={place.id} disabled={place.id === other}>{place.name}</option>)}
      </select>
    </Field>
  );

  return (
    <Form action="/bike" onSubmit={() => saveSearch(search)}>
      <SearchTicket stub={<Button type="submit" className="w-full">Compare bikes</Button>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field id="ride-city" label="City">
            <select id="ride-city" name="city" required value={search.city} className="field"
              onChange={(event) => setSearch({ ...search, city: event.target.value, ...firstTwoPlaces(places, event.target.value) })}>
              {cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
            </select>
          </Field>
          {placeSelect("pickup", "Pickup", search.drop)}
          {placeSelect("drop", "Drop", search.pickup)}
          <Field id="ride-when" label="Pickup time">
            <select id="ride-when" name={isLater ? undefined : "when"} value={isLater ? "later" : "now"} className="field"
              onChange={(event) => setSearch({ ...search, when: event.target.value === "now" ? "now" : `${today}T23:30` })}>
              <option value="now">Now</option>
              <option value="later">Choose a time</option>
            </select>
            {isLater && (
              <input type="datetime-local" name="when" required aria-label="Pickup date and time" value={search.when} className="field mt-2"
                min={`${today}T00:00`} max={`${lastDate}T23:59`}
                onChange={(event) => { if (event.target.value) setSearch({ ...search, when: event.target.value.slice(0, 16) }); }} />
            )}
          </Field>
        </div>
      </SearchTicket>
    </Form>
  );
}
