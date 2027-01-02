import "server-only";
import { z } from "zod";
import { applyBusFilters, DEFAULT_BUS_FILTERS, departureSlot, type BusFilters } from "@/lib/domain/bus-filters";
import { forSeatType, recommendBuses } from "@/lib/domain/recommend";
import { RIDE_PROVIDERS } from "@/lib/domain/rides";
import { formatDay, formatDuration, formatTime } from "@/lib/domain/time";
import type { BusResult, BusSearch, City, Movie } from "@/lib/domain/types";
import * as bookings from "@/lib/services/bookings";
import * as buses from "@/lib/services/buses";
import { listCities, listPlaces } from "@/lib/services/catalogue";
import { AppError } from "@/lib/services/errors";
import { releaseHold } from "@/lib/services/holds";
import * as movies from "@/lib/services/movies";
import * as rides from "@/lib/services/rides";
import type { TurnContext } from "../context";
import { findByName, findMovie } from "../names";
import { defineTool, isoDate, ticketCount, timeOfDay } from "./define";

/** Enough for the model to compare; the screen shows the full list. */
const MAX_OPTIONS = 5;
/** The options that "first", "second" and "third" can mean. */
const MAX_OFFERED = 3;

export async function requireCity(name: string): Promise<City> {
  const cities = await listCities();
  const city = findByName(cities, name);
  if (!city) throw new AppError("INVALID_INPUT", `VOYRA does not serve "${name}". Cities: ${cities.map((c) => c.name).join(", ")}.`);
  return city;
}

/** A new search means the old seats no longer apply, so they go back on sale. */
async function leaveOldSelection(turn: TurnContext): Promise<void> {
  if (!turn.booking.selection) return;
  if (turn.booking.hold) await releaseHold(await turn.caller.holderId());
  turn.emit({ type: "leaveSelection" });
}

/** The list price of a mixed bus is its cheapest seat, which may not be the type asked for. */
async function priceForSeatType(found: BusResult[], filters: BusFilters): Promise<BusResult[]> {
  if (filters.sleeper === filters.seater) return found;
  const seatType = filters.sleeper ? "sleeper" : "seater";
  return Promise.all(found.map(async (bus) => (
    bus.isSleeper && bus.isSeater ? forSeatType(bus, (await buses.getBusSeats(bus.id, null)).seats, seatType) : bus
  )));
}

/** Runs the search, points the screen at the results and returns the best few. */
export async function showBuses(turn: TurnContext, search: BusSearch, filters: BusFilters, seats: number) {
  const all = await buses.searchBuses(search);
  const matching = await priceForSeatType(applyBusFilters(all, filters), filters);
  const best = recommendBuses(matching, { seats, isCheapest: filters.sort === "price" }).slice(0, MAX_OPTIONS);
  const offeredIds = best.slice(0, MAX_OFFERED).map(({ bus }) => bus.id);
  turn.emit(
    { type: "busSearch", search }, { type: "filters", filters }, { type: "highlight", ids: offeredIds.slice(0, 1) },
    { type: "wishes", wishes: { kind: "bus", from: search.from, to: search.to, date: search.date, offeredIds, proposedDate: null } },
    { type: "navigate", path: `/bus?${new URLSearchParams({ ...search })}` },
  );
  const seatType = filters.sleeper === filters.seater ? "cheapest seat" as const : filters.sleeper ? "sleeper" as const : "seater" as const;
  return {
    date: search.date,
    buses_that_day: all.length,
    buses_matching: matching.length,
    options_best_first: best.map(({ bus, reason }) => ({
      bus_id: bus.id, operator: bus.operator, type: bus.busType, day: formatDay(bus.departsAt),
      departs: formatTime(bus.departsAt), arrives: formatTime(bus.arrivesAt), duration: formatDuration(bus.durationMin),
      fare_from_inr: bus.fromPriceInr, fare_is_for: seatType,
      seats_left: bus.seatsLeft, rating: bus.rating, why: reason,
    })),
  };
}

export const searchBuses = defineTool({
  place: "server",
  description: "Find buses between two cities on a date and show them on screen. Call again with a new date or filter to change the search; seats picked before are released.",
  input: z.object({
    from: z.string().describe("City name, nicknames such as Madras or Kovai are fine"),
    to: z.string().describe("City name"),
    date: isoDate,
    time_of_day: timeOfDay.optional(),
    seat_type: z.enum(["sleeper", "seater"]).optional(),
    ac: z.boolean().optional(),
    cheapest: z.boolean().optional().describe("True when the traveller wants the lowest price"),
    tickets: ticketCount.optional(),
  }),
  run: async (input, turn) => {
    const [from, to] = await Promise.all([requireCity(input.from), requireCity(input.to)]);
    const filters: BusFilters = {
      ...DEFAULT_BUS_FILTERS, ac: input.ac ?? false, sleeper: input.seat_type === "sleeper", seater: input.seat_type === "seater",
      slots: input.time_of_day ? [input.time_of_day] : [], sort: input.cheapest ? "price" : "departure",
    };
    const seats = input.tickets ?? turn.booking.wishes.count ?? 1;
    // Search first: if the date is not valid, the seats already picked stay.
    const search = { from: from.id, to: to.id, date: input.date };
    await buses.searchBuses(search);
    await leaveOldSelection(turn);
    if (input.tickets) turn.emit({ type: "wishes", wishes: { count: input.tickets } });
    return { route: `${from.name} to ${to.name}`, ...(await showBuses(turn, search, filters, seats)) };
  },
});

export const searchMovies = defineTool({
  place: "server",
  description: "List the films showing in a city on a date and show them on screen.",
  input: z.object({ city: z.string(), date: isoDate }),
  run: async (input, turn) => {
    const city = await requireCity(input.city);
    const films = await movies.searchMovies({ city: city.id, date: input.date });
    turn.emit(
      { type: "movieSearch", search: { city: city.id, date: input.date } },
      { type: "wishes", wishes: { kind: "movie", city: city.id, date: input.date } },
      { type: "navigate", path: `/movies?${new URLSearchParams({ city: city.id, date: input.date })}` },
    );
    return {
      city: city.name, date: input.date,
      films: films.map((film) => ({ movie_id: film.id, title: film.title, language: film.language, genres: film.genres })),
    };
  },
});

interface ShowOption {
  show_id: string; movie_id: string; movie: string; theatre: string; area: string;
  day: string; starts: string; fare_from_inr: number; seats_left: number;
}
interface FoundShow { option: ShowOption; startsAt: string }

async function showsOf(film: Movie, city: string, date: string): Promise<FoundShow[]> {
  const theatres = await movies.getShowtimes({ city, movieId: film.id, date });
  return theatres.flatMap((theatre) => theatre.shows.map((show) => ({
    startsAt: show.startsAt,
    option: {
      show_id: show.id, movie_id: film.id, movie: film.title, theatre: theatre.name, area: theatre.area,
      day: formatDay(show.startsAt), starts: formatTime(show.startsAt), fare_from_inr: show.fromPriceInr, seats_left: show.seatsLeft,
    },
  })));
}

/** One show per film first, so three options are three different films. */
function variedFirst(shows: ShowOption[]): ShowOption[] {
  const seen = new Set<string>();
  const firsts = shows.filter((show) => !seen.has(show.movie_id) && seen.add(show.movie_id));
  return [...firsts, ...shows.filter((show) => !firsts.includes(show))];
}

export const getShowtimes = defineTool({
  place: "server",
  description: "Find shows with free seats in a city on a date, for one film or for any film. Shows the film or the film list on screen.",
  input: z.object({
    city: z.string(), date: isoDate,
    movie: z.string().optional().describe("Film title or movie_id. Leave out for any film"),
    time_of_day: timeOfDay.optional(),
    tickets: ticketCount.optional(),
  }),
  run: async (input, turn) => {
    const city = await requireCity(input.city);
    const films = await movies.searchMovies({ city: city.id, date: input.date });
    const wanted = input.movie ? findMovie(films, input.movie) : null;
    if (input.movie && !wanted) {
      throw new AppError("NOT_FOUND", `"${input.movie}" has no more shows in ${city.name} that day. Showing: ${films.map((f) => f.title).join(", ") || "nothing"}.`);
    }
    const seats = input.tickets ?? turn.booking.wishes.count ?? 1;
    const all = (await Promise.all((wanted ? [wanted] : films).map((film) => showsOf(film, city.id, input.date))))
      .flat().filter(({ option }) => option.seats_left >= seats).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const inSlot = input.time_of_day ? all.filter((show) => departureSlot(show.startsAt) === input.time_of_day) : all;
    const options = variedFirst((inSlot.length > 0 ? inSlot : all).map(({ option }) => option)).slice(0, MAX_OPTIONS);
    const spoken = options.slice(0, MAX_OFFERED);

    await leaveOldSelection(turn);
    const query = new URLSearchParams({ city: city.id, date: input.date });
    turn.emit(
      { type: "movieSearch", search: { city: city.id, date: input.date } },
      { type: "highlight", ids: spoken.flatMap((show) => [show.show_id, show.movie_id]) },
      { type: "wishes", wishes: {
        kind: "movie", city: city.id, date: input.date, offeredIds: spoken.map((show) => show.show_id), proposedDate: null,
        movieId: wanted?.id ?? null, ...(input.tickets ? { count: input.tickets } : {}),
      } },
      { type: "navigate", path: wanted ? `/movies/${wanted.id}?${query}` : `/movies?${query}` },
    );
    return {
      city: city.name, date: input.date,
      time_of_day_available: input.time_of_day ? inSlot.length > 0 : true,
      shows: options,
    };
  },
});

export const compareRides = defineTool({
  place: "server",
  description: "Compare estimated bike fares and times of Rapido, Uber, Ola and Namma Yatri between two places in one city. Fares are always estimates.",
  input: z.object({
    pickup: z.string().describe("Area or landmark, for example T Nagar"),
    drop: z.string(),
    city: z.string().optional().describe("Only needed when the place name exists in two cities"),
    when: z.string().optional().describe('"now" (default) or India time as YYYY-MM-DDTHH:mm'),
  }),
  run: async (input, turn) => {
    const places = await listPlaces();
    const city = input.city ? await requireCity(input.city) : null;
    const near = city ? places.filter((place) => place.cityId === city.id) : places;
    const pickup = findByName(near, input.pickup);
    const drop = findByName(pickup ? near.filter((place) => place.cityId === pickup.cityId) : near, input.drop);
    // "Anna Nagar" exists in two cities, so the drop may decide the city.
    const start = pickup && drop ? pickup : findByName(near.filter((place) => place.cityId === findByName(near, input.drop)?.cityId), input.pickup);
    const end = drop ?? findByName(near, input.drop);
    if (!start || !end || start.cityId !== end.cityId) {
      const known = near.filter((place) => place.cityId === (pickup ?? end)?.cityId).map((place) => place.name);
      throw new AppError("INVALID_INPUT", `Pickup and drop must be known places in one city.${known.length > 0 ? ` Places: ${known.join(", ")}.` : ""}`);
    }

    const search = { city: start.cityId, pickup: start.id, drop: end.id, when: input.when ?? "now" };
    const comparison = await rides.compareRides(search);
    await leaveOldSelection(turn);
    turn.emit(
      { type: "rideSearch", search },
      { type: "highlight", ids: comparison.options.slice(0, 1).map((option) => option.providerId) },
      { type: "wishes", wishes: {
        kind: "ride", city: start.cityId, pickup: start.id, drop: end.id, when: search.when,
        offeredIds: comparison.options.slice(0, MAX_OFFERED).map((option) => option.providerId),
      } },
      { type: "navigate", path: `/bike?${new URLSearchParams(search)}` },
    );
    return {
      trip: `${comparison.pickup} to ${comparison.drop}`, distance_km: comparison.distanceKm, fares_are: "estimates",
      options_best_first: comparison.options.map((option) => ({
        ride_app: option.providerId, name: option.providerName, estimated_fare_inr: option.estimatedFareInr,
        wait_min: option.waitMin, travel_min: option.travelMin, badges: option.badges, why: option.reason,
      })),
    };
  },
});
export const rideApp = z.enum(RIDE_PROVIDERS);

export const getMyBookings = defineTool({
  place: "server",
  description: "List the traveller's own bookings, newest first, and open My bookings. Needs login.",
  input: z.object({}),
  run: async (_input, turn) => {
    await turn.caller.customer();
    const mine = await bookings.getMyBookings(await turn.caller.db());
    turn.emit({ type: "navigate", path: "/bookings" });
    return {
      bookings: mine.slice(0, MAX_OPTIONS).map((booking) => ({
        booking_id: booking.code, title: booking.summary.title, day: formatDay(booking.summary.startsAt), starts_at: booking.summary.startsAt,
        starts: formatTime(booking.summary.startsAt), seats: booking.summary.seats.map((seat) => seat.seatNo),
        total_inr: booking.summary.totalInr, status: booking.status, can_be_cancelled: booking.isUpcoming,
      })),
    };
  },
});
