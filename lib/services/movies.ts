import "server-only";
import { adminDb, publicDb } from "@/lib/db/clients";
import type { Database } from "@/lib/db/database.types";
import { seatPrice } from "@/lib/domain/pricing";
import { addDays, istInstant } from "@/lib/domain/time";
import type { City, Movie, ShowDetail, TheatreShowtimes } from "@/lib/domain/types";
import {
  eventIdSchema, movieSearchSchema, showtimesSchema, validate, type MovieSearchInput, type ShowtimesInput,
} from "@/lib/validation/schemas";
import { toCity } from "./catalogue";
import { AppError, fromDatabase } from "./errors";
import { loadSeats } from "./seat-map";

type MovieRow = Database["public"]["Tables"]["movies"]["Row"];

function toMovie(row: MovieRow): Movie {
  return {
    id: row.id, title: row.title, titleTa: row.title_ta, language: row.language, genres: row.genres,
    runtimeMin: row.runtime_min, certificate: row.certificate, synopsis: row.synopsis, posterPath: row.poster_path,
  };
}

/** Cities that have a cinema. With a film, only cities where it is playing. */
export async function listMovieCities(movieId?: string): Promise<City[]> {
  let query = publicDb().from("cities")
    .select("id, name, name_ta, state, aliases, theatres!inner(id, shows!inner(movie_id, starts_at))")
    .gt("theatres.shows.starts_at", new Date().toISOString())
    .limit(1, { referencedTable: "theatres.shows" })
    .order("name");
  if (movieId) query = query.eq("theatres.shows.movie_id", movieId);
  const { data, error } = await query;
  if (error) throw fromDatabase(error);
  return data.map(toCity);
}

/** Films with at least one show still to come, in one city and optionally on one day. */
export async function searchMovies(input: MovieSearchInput): Promise<Movie[]> {
  const search = validate(movieSearchSchema, input);
  const now = new Date();
  const dayStart = search.date ? istInstant(search.date, 0) : now;
  let query = publicDb().from("movies")
    .select("*, shows!inner(starts_at, theatres!inner(city_id))")
    .eq("shows.theatres.city_id", search.city)
    .gt("shows.starts_at", (dayStart > now ? dayStart : now).toISOString())
    .limit(1, { referencedTable: "shows" })
    .order("sort_order");
  if (search.date) query = query.lt("shows.starts_at", istInstant(addDays(search.date, 1), 0).toISOString());
  const { data, error } = await query;
  if (error) throw fromDatabase(error);
  return data.map(toMovie);
}

/** Every film VOYRA knows, used to recognise a title in what someone says. */
export async function listMovies(): Promise<Movie[]> {
  const { data, error } = await publicDb().from("movies").select("*").order("sort_order");
  if (error) throw fromDatabase(error);
  return data.map(toMovie);
}

export async function getMovie(movieId: string): Promise<Movie> {
  const { data, error } = await publicDb().from("movies").select("*").eq("id", movieId).maybeSingle();
  if (error) throw fromDatabase(error);
  if (!data) throw new AppError("NOT_FOUND");
  return toMovie(data);
}

export async function getShowtimes(input: ShowtimesInput): Promise<TheatreShowtimes[]> {
  const search = validate(showtimesSchema, input);
  const { data, error } = await adminDb().rpc("search_shows", {
    p_city: search.city, p_movie: search.movieId, p_date: search.date,
  });
  if (error) throw fromDatabase(error);

  const theatres = new Map<string, TheatreShowtimes>();
  for (const row of data) {
    const theatre = theatres.get(row.theatre_id) ?? {
      theatreId: row.theatre_id, name: row.theatre_name, area: row.theatre_area, features: row.theatre_features, shows: [],
    };
    theatre.shows.push({
      id: row.id, screenName: row.screen_name, startsAt: row.starts_at,
      fromPriceInr: seatPrice(row.base_price_inr, row.min_factor), seatsLeft: row.seats_left, totalSeats: row.total_seats,
    });
    theatres.set(row.theatre_id, theatre);
  }
  return [...theatres.values()];
}

/** One show with its film, theatre and live seat map. */
export async function getShowSeats(showId: string, holderId: string | null): Promise<ShowDetail> {
  const id = validate(eventIdSchema, showId);
  const { data: show, error } = await publicDb().from("shows")
    .select("*, movie:movies(*), theatre:theatres(name, area, city:cities(id, name, name_ta, state, aliases))")
    .eq("id", id).maybeSingle();
  if (error) throw fromDatabase(error);
  if (!show) throw new AppError("NOT_FOUND");
  if (Date.parse(show.starts_at) <= Date.now()) throw new AppError("DEPARTED");

  return {
    id: show.id,
    movie: toMovie(show.movie),
    city: toCity(show.theatre.city),
    theatreName: show.theatre.name,
    theatreArea: show.theatre.area,
    screenName: show.screen_name,
    startsAt: show.starts_at,
    endsAt: show.ends_at,
    seats: await loadSeats({ showId: show.id }, show.base_price_inr, holderId),
  };
}
