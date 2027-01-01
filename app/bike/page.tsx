import type { Metadata } from "next";
import { RideOptions } from "@/components/bike/ride-options";
import { BikeSearchForm } from "@/components/home/bike-search-form";
import { LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { addDays, BOOKING_WINDOW_DAYS, formatDay, formatTime, istDateOf } from "@/lib/domain/time";
import { listCities, listPlaces } from "@/lib/services/catalogue";
import { toResult } from "@/lib/services/errors";
import { compareRides } from "@/lib/services/rides";

export const metadata: Metadata = { title: "Compare bike rides" };

export default async function BikePage({ searchParams }: PageProps<"/bike">) {
  const params = await searchParams;
  const search = {
    city: String(params.city ?? "chennai"), pickup: String(params.pickup ?? "chennai-t-nagar"),
    drop: String(params.drop ?? "chennai-guindy"), when: String(params.when ?? "now"),
  };
  const today = istDateOf(new Date());
  const [cities, places, result] = await Promise.all([listCities(), listPlaces(), toResult(() => compareRides(search))]);

  return (
    <PageShell>
      {result.ok ? (
        <PageHeading title={`${result.data.pickup} to ${result.data.drop}`}>
          {result.data.distanceKm} km by road in {result.data.cityName}, pickup {search.when === "now" ? "now" : `${formatDay(result.data.pickupAt)} at ${formatTime(result.data.pickupAt)}`}.
          Every fare here is VOYRA&apos;s own estimate, so check the price in the provider&apos;s app before you ride.
        </PageHeading>
      ) : <PageHeading title="Compare bike rides" />}
      {result.ok ? <RideOptions options={result.data.options} search={search} title={`${result.data.pickup} to ${result.data.drop}`} /> : (
        <Notice tone="error" title="That search did not work" actions={<LinkButton href="/?tab=bike" variant="ink">Search again</LinkButton>}>{result.error.message}</Notice>
      )}
      <section aria-labelledby="another-trip" className="pt-14">
        <h2 id="another-trip" className="board mb-4 text-[2rem]">Compare another trip</h2>
        {/* The key resets the form when a new search is opened */}
        <BikeSearchForm key={JSON.stringify(search)} cities={cities} places={places} today={today} lastDate={addDays(today, BOOKING_WINDOW_DAYS - 1)} {...(result.ok ? { initial: search } : {})} />
      </section>
    </PageShell>
  );
}
