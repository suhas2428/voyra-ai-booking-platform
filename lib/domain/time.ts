/**
 * Date helpers for India. India has one time zone with no daylight saving, so
 * IST is always UTC+05:30 and simple arithmetic is enough.
 *
 * IsoDate is a calendar day in India, for example "2027-01-14".
 */
export type IsoDate = string;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export const TIME_ZONE = "Asia/Kolkata";

/** Tickets are on sale for today and the 13 days after it. */
export const BOOKING_WINDOW_DAYS = 14;

export function istDateOf(instant: Date): IsoDate {
  return new Date(instant.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The instant when Indian clocks show this date and minute of the day. */
export function istInstant(date: IsoDate, minutesAfterMidnight: number): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) + minutesAfterMidnight * 60_000 - IST_OFFSET_MS);
}

export function istMinutesOfDay(instant: Date): number {
  const shifted = new Date(instant.getTime() + IST_OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

/** Reads "2027-01-14T21:30" from a datetime-local input as Indian time. */
export function parseIstLocal(value: string): Date {
  return new Date(`${value}:00+05:30`);
}

export function toIstLocal(instant: Date): string {
  return new Date(instant.getTime() + IST_OFFSET_MS).toISOString().slice(0, 16);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function isInBookingWindow(date: IsoDate, now: Date): boolean {
  const today = istDateOf(now);
  return date >= today && date < addDays(today, BOOKING_WINDOW_DAYS);
}

export function bookingWindow(now: Date): IsoDate[] {
  const today = istDateOf(now);
  return Array.from({ length: BOOKING_WINDOW_DAYS }, (_, i) => addDays(today, i));
}

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true,
});
const dayFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short",
});
const fullDayFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric",
});
const longDayFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long",
});

export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso)).toLowerCase();
}

export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso));
}

/** With the year, for printed tickets. */
export function formatFullDay(iso: string): string {
  return fullDayFormat.format(new Date(iso));
}

export function formatDateLabel(date: IsoDate): string {
  return dayFormat.format(istInstant(date, 12 * 60));
}

export function formatLongDate(date: IsoDate): string {
  return longDayFormat.format(istInstant(date, 12 * 60));
}

export function formatRelativeDay(date: IsoDate, today: IsoDate): string {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  return formatDateLabel(date);
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function minutesBetween(startIso: string, endIso: string): number {
  return Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60_000);
}

export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}
