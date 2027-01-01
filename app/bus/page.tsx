import type { Metadata } from "next";
import { BusResults } from "@/components/bus/bus-results";
import { LinkButton } from "@/components/ui/button";
import { DateStrip } from "@/components/ui/date-strip";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { bookingWindow, formatLongDate, istDateOf } from "@/lib/domain/time";
import { searchBuses } from "@/lib/services/buses";
import { listCities, listPopularRoutes } from "@/lib/services/catalogue";
import { toResult } from "@/lib/services/errors";

export const metadata: Metadata = { title: "Buses" };

export default async function BusPage({ searchParams }: PageProps<"/bus">) {
  const params = await searchParams;
  const search = { from: String(params.from ?? ""), to: String(params.to ?? ""), date: String(params.date ?? "") };
  const [cities, result] = await Promise.all([listCities(), toResult(() => searchBuses(search))]);
  const from = cities.find((city) => city.id === search.from);
  const to = cities.find((city) => city.id === search.to);

  if (!result.ok || !from || !to) {
    return (
      <PageShell>
        <PageHeading title="Find a bus" />
        <Notice tone="error" title="That search did not work" actions={<LinkButton href="/" variant="ink">Search again</LinkButton>}>
          {result.ok ? "Choose two cities from the list." : result.error.message}
        </Notice>
      </PageShell>
    );
  }

  const now = new Date();
  const buses = result.data;
  return (
    <PageShell>
      <PageHeading title={`${from.name} to ${to.name}`} titleTa={`${from.nameTa} – ${to.nameTa}`}>{formatLongDate(search.date)}</PageHeading>
      <DateStrip dates={bookingWindow(now)} selected={search.date} today={istDateOf(now)}
        hrefFor={(date) => `/bus?from=${from.id}&to=${to.id}&date=${date}`} />
      <div className="mt-6">
        {buses.length > 0 ? <BusResults buses={buses} search={search} /> : <NoBuses fromId={from.id} fromName={from.name} toId={to.id} toName={to.name} date={search.date} />}
      </div>
    </PageShell>
  );
}

async function NoBuses(props: { fromId: string; fromName: string; toId: string; toName: string; date: string }) {
  const routes = await listPopularRoutes(props.fromId);
  const runsOnOtherDays = routes.some((route) => route.to.id === props.toId);
  return (
    <Notice title={runsOnOtherDays ? "No more buses on this day" : `No direct bus from ${props.fromName} to ${props.toName}`}
      actions={runsOnOtherDays ? undefined : routes.slice(0, 4).map((route) => (
        <LinkButton key={route.id} href={`/bus?from=${props.fromId}&to=${route.to.id}&date=${props.date}`} variant="ink">To {route.to.name}</LinkButton>
      ))}>
      {runsOnOtherDays ? "The last one has already left. Pick another day above." : `These cities have a direct bus from ${props.fromName}.`}
    </Notice>
  );
}
