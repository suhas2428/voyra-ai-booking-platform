import { describe, expect, it } from "vitest";
import { addDays, istDateOf } from "@/lib/domain/time";
import { searchBuses } from "@/lib/services/buses";
import { listCities, listPopularRoutes } from "@/lib/services/catalogue";
import { getShowtimes, listMovieCities, searchMovies } from "@/lib/services/movies";
import { compareRides } from "@/lib/services/rides";
import { TOMORROW } from "../support/booking-fixtures";

const today = istDateOf(new Date());
const invalid = expect.objectContaining({ code: "INVALID_INPUT" });

describe("search services", () => {
  it("lists 12 cities and the popular routes", async () => {
    expect(await listCities()).toHaveLength(12);
    expect((await listPopularRoutes()).map((r) => r.to.id)).toContain("madurai");
  });

  it("finds night sleepers from Chennai to Madurai", async () => {
    const buses = await searchBuses({ from: "chennai", to: "madurai", date: TOMORROW });
    expect(buses.some((b) => b.isSleeper && b.seatsLeft >= 2)).toBe(true);
    expect(buses.every((b) => istDateOf(new Date(b.departsAt)) === TOMORROW)).toBe(true);
  });

  it("hides buses that already left today", async () => {
    const buses = await searchBuses({ from: "chennai", to: "madurai", date: today });
    expect(buses.every((b) => Date.parse(b.departsAt) > Date.now())).toBe(true);
  });

  it("returns an empty list for a route nobody runs", async () => {
    expect(await searchBuses({ from: "mysuru", to: "kochi", date: TOMORROW })).toEqual([]);
  });

  it("refuses past dates, far dates and the same city twice", async () => {
    await expect(searchBuses({ from: "chennai", to: "madurai", date: addDays(today, -1) })).rejects.toEqual(invalid);
    await expect(searchBuses({ from: "chennai", to: "madurai", date: addDays(today, 14) })).rejects.toEqual(invalid);
    await expect(searchBuses({ from: "chennai", to: "chennai", date: TOMORROW })).rejects.toEqual(invalid);
  });

  it("finds films and showtimes in Coimbatore", async () => {
    expect((await listMovieCities()).map((c) => c.id)).toEqual(["bengaluru", "chennai", "coimbatore", "kochi", "madurai"]);
    const films = await searchMovies({ city: "coimbatore", date: TOMORROW });
    expect(films.length).toBeGreaterThan(4);
    const theatres = await getShowtimes({ city: "coimbatore", movieId: films[0]!.id, date: TOMORROW });
    expect(theatres[0]!.shows.length).toBeGreaterThan(0);
  });

  it("offers a film only in cities where it plays", async () => {
    expect((await listMovieCities("uppu-kaatru")).map((c) => c.id)).toEqual(["chennai", "madurai"]);
  });

  it("compares bikes from T Nagar to Guindy, and refuses a drop in another city", async () => {
    const ride = { city: "chennai", pickup: "chennai-t-nagar", drop: "chennai-guindy", when: "now" };
    const comparison = await compareRides(ride);
    expect(comparison.options).toHaveLength(4);
    await expect(compareRides({ ...ride, drop: "madurai-kk-nagar" })).rejects.toEqual(invalid);
    await expect(compareRides({ ...ride, when: `${addDays(today, -1)}T10:00` })).rejects.toEqual(invalid);
  });
});
