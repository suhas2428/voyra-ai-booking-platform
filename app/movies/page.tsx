import type { Metadata } from "next";
import { CityTabs } from "@/components/movies/city-tabs";
import { MovieGrid } from "@/components/movies/movie-grid";
import { LinkButton } from "@/components/ui/button";
import { DateStrip } from "@/components/ui/date-strip";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { addDays, bookingWindow, istDateOf } from "@/lib/domain/time";
import { toResult } from "@/lib/services/errors";
import { listMovieCities, searchMovies } from "@/lib/services/movies";

export const metadata: Metadata = { title: "Movies" };

export default async function MoviesPage({ searchParams }: PageProps<"/movies">) {
  const params = await searchParams;
  const now = new Date();
  const today = istDateOf(now);
  const city = String(params.city ?? "chennai");
  const date = String(params.date ?? today);
  const [cities, result] = await Promise.all([listMovieCities(), toResult(() => searchMovies({ city, date }))]);
  const cityName = cities.find((c) => c.id === city)?.name;

  if (!result.ok || !cityName) {
    return (
      <PageShell>
        <PageHeading title="Movies" />
        <Notice tone="error" title="That search did not work" actions={<LinkButton href="/movies" variant="ink">Movies in Chennai today</LinkButton>}>
          {result.ok ? "We have no theatres in that city yet." : result.error.message}
        </Notice>
      </PageShell>
    );
  }
  return (
    <PageShell>
      <PageHeading title={`Movies in ${cityName}`} />
      <CityTabs cities={cities} selected={city} hrefFor={(id) => `/movies?city=${id}&date=${date}`} />
      <DateStrip dates={bookingWindow(now)} selected={date} today={today} hrefFor={(d) => `/movies?city=${city}&date=${d}`} />
      <div className="mt-8">
        {result.data.length > 0 ? <MovieGrid movies={result.data} city={city} date={date} /> : (
          <Notice title="No more shows today" actions={<LinkButton href={`/movies?city=${city}&date=${addDays(today, 1)}`} variant="ink">See tomorrow&apos;s shows</LinkButton>}>
            The last show in {cityName} has started.
          </Notice>
        )}
      </div>
    </PageShell>
  );
}
