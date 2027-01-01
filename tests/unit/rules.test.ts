import { describe, expect, it } from "vitest";
import { applyBusFilters, DEFAULT_BUS_FILTERS, departureSlot } from "@/lib/domain/bus-filters";
import { formatInr } from "@/lib/domain/money";
import { priceSeats, seatPrice } from "@/lib/domain/pricing";
import { safeNextPath } from "@/lib/domain/redirects";
import { quoteRefund } from "@/lib/domain/refunds";
import { neighbourSeat, seatsLabel, toggleSeat } from "@/lib/domain/seats";
import type { BusResult, Seat } from "@/lib/domain/types";

describe("prices", () => {
  it("rounds a seat price to ₹5", () => {
    expect(seatPrice(930, 1.1)).toBe(1025);
    expect(seatPrice(150, 0.7)).toBe(105);
  });
  it("adds a 4% fee, capped at ₹120", () => {
    expect(priceSeats([500, 500])).toEqual({ subtotalInr: 1000, feeInr: 40, totalInr: 1040 });
    expect(priceSeats([2000, 2000]).feeInr).toBe(120);
  });
  it("uses Indian digit grouping", () => {
    expect(formatInr(124500)).toBe("₹1,24,500");
  });
});

describe("refunds", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  const inHours = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
  it.each([[24, 900], [23.9, 600], [4, 600], [3.9, 250]])("%d hours before gives ₹%d of ₹1000", (hours, refund) => {
    expect(quoteRefund("bus", 1000, inHours(hours), now).refundInr).toBe(refund);
  });
  it("is free for demo rides", () => {
    expect(quoteRefund("ride", 84, inHours(0.1), now).refundInr).toBe(84);
  });
});

describe("bus filters", () => {
  const bus = (over: Partial<BusResult>): BusResult => ({
    id: "a", operator: "Test", rating: 4, busType: "AC Sleeper", isAc: true, isSleeper: true, isSeater: false,
    amenities: [], departsAt: "2027-01-02T16:00:00Z", arrivesAt: "2027-01-03T00:00:00Z", durationMin: 480,
    distanceKm: 462, fromPriceInr: 900, seatsLeft: 10, totalSeats: 36, ...over,
  });
  const buses = [
    bus({ id: "night-sleeper" }),
    bus({ id: "morning-seater", isSleeper: false, isSeater: true, isAc: false, departsAt: "2027-01-02T02:00:00Z", fromPriceInr: 400 }),
    bus({ id: "hybrid", isSeater: true, departsAt: "2027-01-02T12:30:00Z", fromPriceInr: 700, rating: 4.8 }),
  ];
  const ids = (filters: Partial<typeof DEFAULT_BUS_FILTERS>) =>
    applyBusFilters(buses, { ...DEFAULT_BUS_FILTERS, ...filters }).map((b) => b.id);

  it("sorts by departure by default, and by price or rating on request", () => {
    expect(ids({})).toEqual(["morning-seater", "hybrid", "night-sleeper"]);
    expect(ids({ sort: "price" })[0]).toBe("morning-seater");
    expect(ids({ sort: "rating" })[0]).toBe("hybrid");
  });
  it("keeps a mixed bus under both sleeper and seater", () => {
    expect(ids({ sleeper: true })).toEqual(["hybrid", "night-sleeper"]);
    expect(ids({ seater: true })).toEqual(["morning-seater", "hybrid"]);
  });
  it("combines filters", () => {
    expect(ids({ ac: true, slots: ["night"] })).toEqual(["night-sleeper"]);
  });
  it("treats 2 am as night and 4 am as morning", () => {
    expect(departureSlot("2027-01-01T20:30:00Z")).toBe("night");
    expect(departureSlot("2027-01-01T22:30:00Z")).toBe("morning");
  });
});

describe("seat selection", () => {
  it("toggles a seat and stops at six", () => {
    expect(toggleSeat(["L1"], "L2")).toEqual(["L1", "L2"]);
    expect([seatsLabel(["L1"]), seatsLabel(["L1", "L2"])]).toEqual(["Seat L1", "Seats L1, L2"]);
    expect(toggleSeat(["L1", "L2"], "L1")).toEqual(["L2"]);
    expect(toggleSeat(["1", "2", "3", "4", "5", "6"], "7")).toBeNull();
  });
  it("moves between seats with the arrow keys, across the aisle", () => {
    const seat = (seatNo: string, row: number, col: number): Seat =>
      ({ seatNo, row, col, deck: "lower", category: "lower_berth", priceInr: 1, status: "available" });
    const seats = [seat("L1", 1, 1), seat("L2", 1, 3), seat("L4", 2, 1)];
    expect(neighbourSeat(seats, seats[0]!, "right")?.seatNo).toBe("L2");
    expect(neighbourSeat(seats, seats[0]!, "down")?.seatNo).toBe("L4");
    expect(neighbourSeat(seats, seats[0]!, "left")).toBeNull();
  });
});

describe("login redirects", () => {
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null])(
    "refuses %s", (next) => expect(safeNextPath(next)).toBe("/"));
  it("keeps a path inside the site", () => {
    expect(safeNextPath("/checkout?x=1")).toBe("/checkout?x=1");
  });
});
