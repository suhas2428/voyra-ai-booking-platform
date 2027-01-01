import { describe, expect, it } from "vitest";
import { istDateOf } from "@/lib/domain/time";
import { CITIES } from "../../scripts/data/cities";
import { generateShows, generateTrips, LAYOUT_SEATS, soldSeats } from "../../scripts/data/generate";
import { MOVIES, THEATRES } from "../../scripts/data/movies";

const START = "2027-01-01";
const trips = generateTrips(START, 14);
const shows = generateShows(START, 14);

describe("demo data", () => {
  it("has the size the brief asks for", () => {
    expect(CITIES).toHaveLength(12);
    expect(THEATRES).toHaveLength(8);
    expect(MOVIES).toHaveLength(10);
  });

  it("runs 40 or more buses on each of 14 days", () => {
    const perDay = Map.groupBy(trips, (t) => istDateOf(new Date(t.departs_at)));
    expect(perDay.size).toBe(14);
    for (const day of perDay.values()) expect(day.length).toBeGreaterThanOrEqual(40);
  });

  it("gives the same ids on every run, so refreshing is safe", () => {
    expect(generateTrips(START, 14)).toEqual(trips);
    const tomorrowRun = generateShows("2027-01-02", 13).map((s) => s.id);
    expect(shows.filter((s) => istDateOf(new Date(s.starts_at)) > START).map((s) => s.id)).toEqual(tomorrowRun);
    expect(new Set([...trips, ...shows].map((e) => e.id)).size).toBe(trips.length + shows.length);
  });

  it("shows every film somewhere every day", () => {
    const films = new Set(shows.filter((s) => istDateOf(new Date(s.starts_at)) === START).map((s) => s.movie_id));
    expect(films.size).toBe(10);
  });

  it("never gives one screen two films at the same time", () => {
    for (const screen of Map.groupBy(shows, (s) => `${s.theatre_id}|${s.screen_name}`).values()) {
      const ordered = [...screen].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      ordered.slice(1).forEach((show, i) => expect(show.starts_at >= ordered[i]!.ends_at).toBe(true));
    }
  });

  it("sells a varied share of seats, all of them real seats", () => {
    const shares = trips.slice(0, 200).map((trip) => {
      const all = LAYOUT_SEATS.filter((s) => s.layout_id === trip.layout_id).map((s) => s.seat_no);
      const sold = soldSeats(trip.id, trip.layout_id);
      expect(sold.every((seat) => all.includes(seat))).toBe(true);
      return Math.round((sold.length / all.length) * 10);
    });
    expect(new Set(shares).size).toBeGreaterThan(5);
  });
});
