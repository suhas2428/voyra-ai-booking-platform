import { describe, expect, it } from "vitest";
import { compareRideOptions, roadDistanceKm } from "@/lib/domain/rides";

const T_NAGAR = { lat: 13.0418, lng: 80.2341 };
const GUINDY = { lat: 13.0067, lng: 80.2206 };
const QUIET = new Date("2027-01-04T09:00:00Z"); // 2:30 pm in India
const RUSH = new Date("2027-01-04T12:30:00Z"); // 6:00 pm in India

describe("bike fare estimates", () => {
  it("measures a believable road distance", () => {
    const km = roadDistanceKm(T_NAGAR, GUINDY);
    expect(km).toBeGreaterThan(4);
    expect(km).toBeLessThan(8);
  });

  it("compares all four providers and always names a cheapest, fastest and best", () => {
    const options = compareRideOptions(5.6, QUIET, "a|b");
    expect(options.map((o) => o.providerId).sort()).toEqual(["namma-yatri", "ola", "rapido", "uber"]);
    for (const badge of ["cheapest", "fastest", "best"] as const) {
      expect(options.filter((o) => o.badges.includes(badge))).toHaveLength(1);
    }
    expect(options[0]?.badges).toContain("best");
    expect(options.every((o) => o.reason.length > 10)).toBe(true);
  });

  it("gives the cheapest badge to the lowest fare and the fastest to the lowest total time", () => {
    const options = compareRideOptions(9, RUSH, "c|d");
    const cheapest = options.find((o) => o.badges.includes("cheapest"));
    const fastest = options.find((o) => o.badges.includes("fastest"));
    expect(cheapest?.estimatedFareInr).toBe(Math.min(...options.map((o) => o.estimatedFareInr)));
    expect(fastest?.totalMin).toBe(Math.min(...options.map((o) => o.totalMin)));
  });

  it("costs more and takes longer in rush hour", () => {
    const uber = (time: Date) => compareRideOptions(8, time, "x").find((o) => o.providerId === "uber")!;
    expect(uber(RUSH).estimatedFareInr).toBeGreaterThan(uber(QUIET).estimatedFareInr);
    expect(uber(RUSH).travelMin).toBeGreaterThan(uber(QUIET).travelMin);
  });

  it("gives the same answer for the same trip", () => {
    expect(compareRideOptions(5, QUIET, "s")).toEqual(compareRideOptions(5, QUIET, "s"));
  });
});
