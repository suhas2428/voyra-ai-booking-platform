import { describe, expect, it } from "vitest";
import { findProblem } from "@/lib/agent/gemini/guard";
import { suggestSeats } from "@/lib/domain/recommend";
import type { Seat } from "@/lib/domain/types";
import { changeBooking, EMPTY_BOOKING, type BookingData } from "@/lib/store/booking-state";

describe("answers written by the AI", () => {
  const facts = JSON.stringify({ departs: "9:35 pm", fare_from_inr: 1090, booking_id: "VYRABC234" });
  it.each([
    "Kadal Line leaves at 9:35 pm from ₹1,090.", "1090 rupees, 9:35 PM", "I never take passwords by voice.", "Booking VYRABC234 is for tomorrow.", "Nothing is booked yet.",
  ])("accepts %j", (text) => expect(findProblem(text, facts)).toBeNull());
  it.each([
    "It costs ₹999.", "Leaves at 9:45 pm.", "Leaves at 9 pm.", "Your ID is VYRZZZ999.", "Please tell me your password.", "OTP sollunga", "Your ticket is booked!", "கட்டணம் 500 ரூபாய்",
  ])("refuses %j", (text) => expect(findProblem(text, facts)).not.toBeNull());
});

describe("seat suggestions", () => {
  const hall: Seat[] = ["A", "B", "C", "D", "E"].flatMap((row, r) => Array.from({ length: 8 }, (_, c) => ({
    seatNo: `${row}${c + 1}`, deck: "hall" as const, row: r + 1, col: c + 1, category: "prime", priceInr: 150, status: "available" as const,
  })));
  it("picks neighbours in the middle row", () => {
    const seats = suggestSeats(hall, { count: 3, area: "middle", seatType: null });
    expect(seats).toHaveLength(3);
    expect(seats?.every((seatNo) => seatNo.startsWith("C"))).toBe(true);
    const numbers = seats!.map((seatNo) => Number(seatNo.slice(1)));
    expect(Math.max(...numbers) - Math.min(...numbers)).toBe(2);
  });
  it("never picks a taken seat and says when there is no room", () => {
    const busy = hall.map((seat) => (seat.row === 3 ? { ...seat, status: "booked" as const } : seat));
    expect(suggestSeats(busy, { count: 3, area: "middle", seatType: null })?.some((seatNo) => seatNo.startsWith("C"))).toBe(false);
    expect(suggestSeats(busy.slice(0, 2), { count: 3, area: null, seatType: null })).toBeNull();
  });
});

describe("the shared booking state", () => {
  const change = (data: BookingData, ...actions: Parameters<typeof changeBooking>[1][]) => actions.reduce((d, action) => ({ ...d, ...changeBooking(d, action) }), data);
  const hold = { type: "hold" as const, hold: { holdId: "h", seatNos: ["L4"], expiresAt: "2027-01-01T00:05:00Z", serverNow: "2027-01-01T00:00:00Z" } };
  const bus = (eventId: string) => ({ type: "select" as const, selection: { kind: "bus" as const, eventId, title: "" } });

  it("keeps travellers when the bus changes, and drops its seats", () => {
    const priya = { name: "Priya", age: "24", gender: "female" as const };
    const first = change(EMPTY_BOOKING, bus("a"), { type: "wishes", wishes: { passengers: [priya] } }, { type: "seats", seatNos: ["L4"] }, hold);
    expect(first.passengers.L4).toEqual(priya);
    const second = change(first, bus("b"));
    expect(second).toMatchObject({ seatNos: [], hold: null, passengers: {}, prepared: null });
    expect(change(second, hold).passengers.L4).toEqual(priya);
  });
  it("does not overwrite a passenger typed by hand", () => {
    const typed = { name: "Meena", age: "30", gender: "female" as const };
    const data = change(EMPTY_BOOKING, bus("a"), { type: "passengers", passengers: { L4: typed } }, hold);
    expect(data.passengers.L4).toEqual(typed);
  });
});
