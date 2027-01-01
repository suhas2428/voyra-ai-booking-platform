import type { Metadata } from "next";
import { CityTabs } from "@/components/movies/city-tabs";
import { Poster } from "@/components/movies/poster";
import { Showtimes } from "@/components/movies/showtimes";
import { LinkButton } from "@/components/ui/button";
import { DateStrip } from "@/components/ui/date-strip";
import { Notice } from "@/components/ui/notice";
import { PageHeading, PageShell } from "@/components/ui/page-heading";
import { bookingWindow, formatDuration, istDateOf } from "@/lib/domain/time";
import { toResult } from "@/lib/services/errors";
import { getMovie, getShowtimes, listMovieCities } from "@/lib/services/movies";

export const metadata: Metadata = { title: "Showtimes" };

export default async function MoviePage({ params, searchParams }: PageProps<"/movies/[movieId]">) {
  const [{ movieId }, query] = await Promise.all([params, searchParams]);
  const now = new Date();
  const today = istDateOf(now);
  const date = String(query.date ?? today);
  const [movieResult, cities] = await Promise.all([toResult(() => getMovie(movieId)), listMovieCities(movieId)]);
  const city = cities.find((c) => c.id === query.city) ?? cities[0];
  const showtimes = await toResult(() => getShowtimes({ movieId, city: city?.id ?? "", date }));

  if (!movieResult.ok) {
    return (
      <PageShell>
        <PageHeading title="Film not found" />
        <Notice tone="error" title={movieResult.error.message} actions={<LinkButton href="/movies" variant="ink">See all movies</LinkButton>} />
      </PageShell>
    );
  }
  const movie = movieResult.data;
  const hrefFor = (next: { city?: string; date?: string }) => `/movies/${movie.id}?city=${next.city ?? city?.id ?? ""}&date=${next.date ?? date}`;

  return (
    <PageShell>
      <div className="grid gap-x-10 gap-y-4 pt-24 md:grid-cols-[15rem_1fr] md:pt-28">
        <div className="w-36 md:sticky md:top-6 md:w-full md:self-start"><Poster movie={movie} sizes="240px" priority /></div>
        <div className="min-w-0">
          <h1 className="board text-[clamp(2.3rem,8vw,3.8rem)]">{movie.title}</h1>
          <p className="mt-2 text-mist">{movie.language}. {movie.genres.join(", ")}. {formatDuration(movie.runtimeMin)}. Rated {movie.certificate}.</p>
          <p className="mb-6 mt-3 max-w-[58ch] text-[1.08rem]">{movie.synopsis}</p>
          {city && <CityTabs cities={cities} selected={city.id} hrefFor={(id) => hrefFor({ city: id })} />}
          <DateStrip dates={bookingWindow(now)} selected={date} today={today} hrefFor={(d) => hrefFor({ date: d })} />
          <div className="mt-6">
            {!showtimes.ok ? <Notice tone="error" title="We could not load showtimes" actions={<LinkButton href={hrefFor({ date: today })} variant="ink">Show today</LinkButton>}>{showtimes.error.message}</Notice>
              : showtimes.data.length === 0 ? <Notice title={`No shows left in ${city?.name ?? "this city"} on this day`}>Pick another day or city above.</Notice>
              : <Showtimes theatres={showtimes.data} />}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
