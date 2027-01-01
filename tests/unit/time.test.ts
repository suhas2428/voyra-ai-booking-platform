import { describe, expect, it } from "vitest";
import {
  addDays, bookingWindow, formatCountdown, formatDuration, formatRelativeDay, formatTime, isInBookingWindow,
  isIsoDate, istDateOf, istInstant, istMinutesOfDay, parseIstLocal, toIstLocal,
} from "@/lib/domain/time";

describe("Indian time", () => {
  it("moves to the next Indian day at 18:30 UTC", () => {
    expect(istDateOf(new Date("2027-01-01T18:29:59Z"))).toBe("2027-01-01");
    expect(istDateOf(new Date("2027-01-01T18:30:00Z"))).toBe("2027-01-02");
  });

  it("converts an Indian clock time to the right instant", () => {
    expect(istInstant("2027-01-02", 21 * 60 + 30).toISOString()).toBe("2027-01-02T16:00:00.000Z");
    expect(istMinutesOfDay(new Date("2027-01-02T16:00:00Z"))).toBe(21 * 60 + 30);
  });

  it("round-trips a datetime-local value", () => {
    expect(toIstLocal(parseIstLocal("2027-03-31T00:05"))).toBe("2027-03-31T00:05");
  });

  it("crosses month and leap-year ends", () => {
    expect(addDays("2027-01-31", 1)).toBe("2027-02-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("rejects dates that do not exist", () => {
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("2027-2-3")).toBe(false);
    expect(isIsoDate("2027-02-28")).toBe(true);
  });

  it("sells tickets for 14 days and never for the past", () => {
    const now = new Date("2027-01-01T20:00:00Z"); // already 2 January in India
    expect(bookingWindow(now)).toHaveLength(14);
    expect(isInBookingWindow("2027-01-01", now)).toBe(false);
    expect(isInBookingWindow("2027-01-02", now)).toBe(true);
    expect(isInBookingWindow("2027-01-15", now)).toBe(true);
    expect(isInBookingWindow("2027-01-16", now)).toBe(false);
  });

  it("formats times, durations and countdowns", () => {
    expect(formatTime("2027-01-02T16:00:00Z")).toBe("9:30 pm");
    expect(formatDuration(480)).toBe("8 h");
    expect(formatDuration(95)).toBe("1 h 35 min");
    expect(formatCountdown(65)).toBe("1:05");
    expect(formatCountdown(-3)).toBe("0:00");
    expect(formatRelativeDay("2027-01-02", "2027-01-01")).toBe("Tomorrow");
  });
});
