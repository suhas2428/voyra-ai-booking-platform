import { z } from "zod";
import { MAX_SEATS_PER_BOOKING } from "@/lib/domain/pricing";
import { RIDE_PROVIDERS } from "@/lib/domain/rides";
import { isInBookingWindow, isIsoDate, parseIstLocal } from "@/lib/domain/time";
import { normalisePhone } from "@/lib/domain/phone";
import { AppError } from "@/lib/services/errors";

/** One set of rules for every input, used by the website and later by the voice agent. */
const slug = z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/);
const travelDate = z.string()
  .refine(isIsoDate, "Choose a valid date.")
  .refine((date) => isInBookingWindow(date, new Date()), "Choose a date from today up to 13 days ahead.");
const seatNo = z.string().trim().regex(/^[A-Z0-9]{2,4}$/);

export const busSearchSchema = z.object({ from: slug, to: slug, date: travelDate })
  .refine((s) => s.from !== s.to, { message: "Choose two different cities.", path: ["to"] });

export const movieSearchSchema = z.object({ city: slug, date: travelDate.optional() });
export const showtimesSchema = z.object({ city: slug, movieId: slug, date: travelDate });
export const eventIdSchema = z.uuid();

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const PAST_GRACE_MS = 5 * 60_000;
const rideTime = z.union([
  z.literal("now"),
  z.string().regex(LOCAL_TIME, "Choose a valid pickup time.").refine((value) => {
    const time = parseIstLocal(value);
    return isIsoDate(value.slice(0, 10)) && time.getTime() > Date.now() - PAST_GRACE_MS
      && isInBookingWindow(value.slice(0, 10), new Date());
  }, "Choose a pickup time from now up to 13 days ahead."),
]);

const rideSearchShape = { city: slug, pickup: slug, drop: slug, when: rideTime };
const differentPlaces = { message: "Pickup and drop must be different.", path: ["drop"] };
export const rideSearchSchema = z.object(rideSearchShape)
  .refine((s) => s.pickup !== s.drop, differentPlaces);

export const holdSeatsSchema = z.object({
  kind: z.enum(["bus", "movie"]),
  eventId: z.uuid(),
  seatNos: z.array(seatNo).min(1, "Choose at least one seat.")
    .max(MAX_SEATS_PER_BOOKING, `You can book up to ${MAX_SEATS_PER_BOOKING} seats at a time.`)
    .refine((seats) => new Set(seats).size === seats.length, "A seat is listed twice."),
});

export const passengerSchema = z.object({
  name: z.string().trim().min(2, "Enter the full name.").max(60, "Use 60 characters or fewer.")
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, "Use letters only."),
  age: z.coerce.number("Enter the age.").int("Enter a whole number.")
    .min(1, "Age must be 1 to 120.").max(120, "Age must be 1 to 120."),
  gender: z.enum(["female", "male", "other"], "Choose one."),
});

/** Accepts the ways people type a number and returns "+919876543210". */
export const whatsappSchema = z.string().trim().min(1, "Enter your WhatsApp number.").max(25, "Enter a valid WhatsApp number.")
  .transform((typed, ctx) => {
    const phone = normalisePhone(typed);
    if (phone) return phone;
    ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number, or start with + and the country code." });
    return z.NEVER;
  });

export const prepareBookingSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("bus"), whatsapp: whatsappSchema, holdId: z.uuid(), boardingId: slug, droppingId: slug,
    passengers: z.array(passengerSchema.extend({ seatNo })).min(1).max(MAX_SEATS_PER_BOOKING),
  }),
  z.object({ kind: z.literal("movie"), whatsapp: whatsappSchema, holdId: z.uuid() }),
  z.object({ kind: z.literal("ride"), whatsapp: whatsappSchema, ...rideSearchShape, providerId: z.enum(RIDE_PROVIDERS) })
    .refine((s) => s.pickup !== s.drop, differentPlaces),
]);

export const confirmTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const bookingCodeSchema = z.string().trim().toUpperCase().regex(/^VYR[A-Z0-9]{6}$/);

const email = z.email("Enter a valid email address.").trim().toLowerCase().max(200);
export const signInSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(72) });
export const signUpSchema = z.object({
  name: passengerSchema.shape.name,
  email,
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer."),
});

export type BusSearchInput = z.input<typeof busSearchSchema>;
export type MovieSearchInput = z.input<typeof movieSearchSchema>;
export type ShowtimesInput = z.input<typeof showtimesSchema>;
export type RideSearchInput = z.input<typeof rideSearchSchema>;
export type HoldSeatsInput = z.input<typeof holdSeatsSchema>;
export type PrepareBookingInput = z.input<typeof prepareBookingSchema>;

/** Parses or throws an INVALID_INPUT error that carries the first helpful message. */
export function validate<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  const first = parsed.error.issues[0];
  // Messages we wrote end with a full stop; Zod's own technical messages do not.
  const friendly = first?.message.endsWith(".") ? first.message : undefined;
  throw new AppError("INVALID_INPUT", friendly);
}
