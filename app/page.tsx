import { HomeHero } from "@/components/home/home-hero";
import { Milestones } from "@/components/home/milestones";
import { MovieGrid } from "@/components/movies/movie-grid";
import { LinkButton } from "@/components/ui/button";
import { addDays, BOOKING_WINDOW_DAYS, istDateOf } from "@/lib/domain/time";
import type { BookingKind } from "@/lib/domain/types";
import { listCities, listPlaces, listPopularRoutes } from "@/lib/services/catalogue";
import { listMovieCities, searchMovies } from "@/lib/services/movies";

const TABS: Record<string, BookingKind> = { bus: "bus", movies: "movie", bike: "ride" };

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const { tab } = await searchParams;
  const today = istDateOf(new Date());
  const [cities, places, movieCities, routes, movies] = await Promise.all([
    listCities(), listPlaces(), listMovieCities(), listPopularRoutes(), searchMovies({ city: "chennai" }),
  ]);
  return (
    <>
      <HomeHero cities={cities} places={places} movieCities={movieCities} today={today}
        lastDate={addDays(today, BOOKING_WINDOW_DAYS - 1)} initialTab={TABS[String(tab)] ?? "bus"} />
      <Milestones routes={routes} date={today} />
      <section aria-labelledby="now-showing" className="mx-auto max-w-6xl px-4 pt-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h2 id="now-showing" className="board text-[2.3rem]">Now showing in Chennai</h2>
          <LinkButton href={`/movies?city=chennai&date=${today}`} variant="quiet">All cities and dates</LinkButton>
        </div>
        <MovieGrid movies={movies} city="chennai" date={today} headingLevel="h3" />
      </section>
    </>
  );
}
