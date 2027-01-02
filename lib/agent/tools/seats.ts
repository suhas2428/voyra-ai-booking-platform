import "server-only";
import { z } from "zod";
import { priceSeats } from "@/lib/domain/pricing";
import { suggestSeats } from "@/lib/domain/recommend";
import { canPickSeat, seatCategoryLabel } from "@/lib/domain/seats";
import { formatDay, formatTime } from "@/lib/domain/time";
import type { Seat } from "@/lib/domain/types";
import * as buses from "@/lib/services/buses";
import { AppError } from "@/lib/services/errors";
import * as holds from "@/lib/services/holds";
import * as movies from "@/lib/services/movies";
import { EMPTY_PASSENGER, type BookingData, type PassengerDraft, type Selection } from "@/lib/store/booking-state";
import { passengerSchema } from "@/lib/validation/schemas";
import type { TurnContext } from "../context";
import { findByName } from "../names";
import { defineTool, ticketCount } from "./define";

interface OpenEvent { selection: Selection & { kind: "bus" | "movie" }; seats: Seat[]; facts: Record<string, string> }

/** Opens a bus with its first stops already chosen, ready for the seat map. */
async function openBus(turn: TurnContext, busId: string): Promise<OpenEvent> {
  const trip = await buses.getBusSeats(busId, await turn.caller.holderId());
  const selection = { kind: "bus" as const, eventId: trip.id, title: `${trip.from.name} to ${trip.to.name}` };
  turn.emit({ type: "select", selection });
  const boarding = trip.boardingPoints.find((stop) => stop.id === turn.booking.boardingId) ?? trip.boardingPoints[0];
  const dropping = trip.droppingPoints.find((stop) => stop.id === turn.booking.droppingId) ?? trip.droppingPoints[0];
  turn.emit(
    { type: "stops", ...(boarding ? { boardingId: boarding.id } : {}), ...(dropping ? { droppingId: dropping.id } : {}) },
    { type: "highlight", ids: [trip.id] }, { type: "navigate", path: `/bus/${trip.id}` },
  );
  return {
    selection, seats: trip.seats,
    facts: {
      bus: `${trip.operator}, ${trip.busType}`, route: selection.title,
      departs: `${formatDay(trip.departsAt)} ${formatTime(trip.departsAt)}`, boarding: boarding?.name ?? "", dropping: dropping?.name ?? "",
      boarding_points: trip.boardingPoints.map((stop) => stop.name).join(", "),
      dropping_points: trip.droppingPoints.map((stop) => stop.name).join(", "),
    },
  };
}

async function openShow(turn: TurnContext, showId: string): Promise<OpenEvent> {
  const show = await movies.getShowSeats(showId, await turn.caller.holderId());
  const selection = { kind: "movie" as const, eventId: show.id, title: show.movie.title };
  turn.emit({ type: "select", selection }, { type: "highlight", ids: [show.id] }, { type: "navigate", path: `/shows/${show.id}` });
  return {
    selection, seats: show.seats,
    facts: { film: show.movie.title, theatre: `${show.theatreName}, ${show.theatreArea}`, starts: `${formatDay(show.startsAt)} ${formatTime(show.startsAt)}` },
  };
}

function openCurrent(turn: TurnContext): Promise<OpenEvent> {
  const { selection } = turn.booking;
  if (selection?.kind === "bus") return openBus(turn, selection.eventId);
  if (selection?.kind === "movie") return openShow(turn, selection.eventId);
  throw new AppError("INVALID_INPUT", "Choose a bus or a show first.");
}

/** Free seats grouped by type, which is much shorter than the whole map. */
function seatSummary(seats: Seat[]) {
  const groups = new Map<string, { free: string[]; price_inr: number }>();
  for (const seat of seats.filter(canPickSeat)) {
    const label = seatCategoryLabel(seat.category);
    const group = groups.get(label) ?? { free: [], price_inr: seat.priceInr };
    group.free.push(seat.seatNo);
    groups.set(label, group);
  }
  return Object.fromEntries(groups);
}

export const getBusSeats = defineTool({
  place: "server",
  description: "Open one bus and read its free seats, prices and stops. To simply pick good seats, call selectSeats instead.",
  input: z.object({ bus_id: z.string() }),
  run: async ({ bus_id }, turn) => {
    const { facts, seats } = await openBus(turn, bus_id);
    return { ...facts, free_seats: seatSummary(seats) };
  },
});

export const getShowSeats = defineTool({
  place: "server",
  description: "Open one show and read its free seats and prices. To simply pick good seats, call selectSeats instead.",
  input: z.object({ show_id: z.string() }),
  run: async ({ show_id }, turn) => {
    const { facts, seats } = await openShow(turn, show_id);
    return { ...facts, free_seats: seatSummary(seats) };
  },
});

function checkSeats(seats: Seat[], wanted: string[]): string[] {
  const seatNos = [...new Set(wanted.map((seatNo) => seatNo.trim().toUpperCase()))];
  for (const seatNo of seatNos) {
    const seat = seats.find((s) => s.seatNo === seatNo);
    if (!seat) throw new AppError("INVALID_INPUT", `There is no seat ${seatNo} here.`);
    if (!canPickSeat(seat)) throw new AppError("SEATS_TAKEN", `Seat ${seatNo} is already taken.`);
  }
  return seatNos;
}

export const selectSeats = defineTool({
  place: "screen",
  description: "Light up seats on the seat map. Give exact seat numbers, or a count and a preference and the best free seats together are chosen. Give bus_id or show_id to open a new one; leave both out to change seats on the one already open. Call holdSeats next.",
  input: z.object({
    bus_id: z.string().optional(),
    show_id: z.string().optional(),
    seat_nos: z.array(z.string().max(4)).min(1).max(6).optional(),
    count: ticketCount.optional(),
    area: z.enum(["front", "middle", "back", "window", "lower", "upper"]).optional().describe("lower and upper are bus decks"),
    seat_type: z.enum(["sleeper", "seater"]).optional(),
  }),
  run: async (input, turn) => {
    const event = input.bus_id ? await openBus(turn, input.bus_id) : input.show_id ? await openShow(turn, input.show_id) : await openCurrent(turn);
    const { wishes } = turn.booking;
    const count = input.seat_nos?.length ?? input.count ?? wishes.count;
    if (!count) throw new AppError("INVALID_INPUT", "How many tickets are needed?");
    const wish = { count, area: input.area ?? wishes.area, seatType: input.seat_type ?? wishes.seatType };
    const seatNos = input.seat_nos ? checkSeats(event.seats, input.seat_nos) : suggestSeats(event.seats, wish);
    if (!seatNos) throw new AppError("INVALID_INPUT", count === 1 ? "No seat like that is free here. Try another place or another time." : `There are not ${count} free seats like that here. Try another place or another time.`);

    turn.emit({ type: "wishes", wishes: wish }, { type: "seats", seatNos });
    const chosen = event.seats.filter((seat) => seatNos.includes(seat.seatNo));
    const price = priceSeats(chosen.map((seat) => seat.priceInr));
    return {
      ...event.facts, seats: chosen.map((seat) => ({ seat: seat.seatNo, type: seatCategoryLabel(seat.category), price_inr: seat.priceInr })),
      total_with_fee_inr: price.totalInr, held: false,
    };
  },
});

export const holdSeats = defineTool({
  place: "server",
  description: "Reserve the selected seats for 5 minutes. Call right after selectSeats.",
  input: z.object({}),
  run: async (_input, turn) => {
    const { selection, seatNos } = turn.booking;
    if (!selection || selection.kind === "ride" || seatNos.length === 0) throw new AppError("INVALID_INPUT", "Select seats first.");
    const hold = await holds.holdSeats({ kind: selection.kind, eventId: selection.eventId, seatNos }, await turn.caller.holderId());
    turn.emit({ type: "hold", hold });
    return { held_seats: hold.seatNos, minutes: 5, still_needed: selection.kind === "bus" ? missingDetails(turn.booking) : [] };
  },
});

export const chooseStops = defineTool({
  place: "screen",
  description: "Change the boarding or dropping point of the open bus.",
  input: z.object({ boarding: z.string().optional(), dropping: z.string().optional() }),
  run: async (input, turn) => {
    const { selection } = turn.booking;
    if (selection?.kind !== "bus") throw new AppError("INVALID_INPUT", "Choose a bus first.");
    const trip = await buses.getBusSeats(selection.eventId, await turn.caller.holderId());
    const pick = (stops: typeof trip.boardingPoints, name: string | undefined) => {
      if (!name) return null;
      const stop = findByName(stops.map((s) => ({ ...s, aliases: [] })), name);
      if (!stop) throw new AppError("INVALID_INPUT", `This bus stops at ${stops.map((s) => s.name).join(", ")}.`);
      return stop;
    };
    const boarding = pick(trip.boardingPoints, input.boarding);
    const dropping = pick(trip.droppingPoints, input.dropping);
    turn.emit({ type: "stops", ...(boarding ? { boardingId: boarding.id } : {}), ...(dropping ? { droppingId: dropping.id } : {}) });
    return { boarding: boarding?.name ?? "unchanged", dropping: dropping?.name ?? "unchanged" };
  },
});

export type PassengerField = keyof PassengerDraft;
export interface MissingDetail { seat: string; number: number; fields: PassengerField[] }

/** What the server would still reject, seat by seat. */
export function missingDetails({ hold, seatNos, passengers }: BookingData): MissingDetail[] {
  return (hold?.seatNos ?? seatNos).flatMap((seat, i) => {
    const parsed = passengerSchema.safeParse(passengers[seat] ?? EMPTY_PASSENGER);
    if (parsed.success) return [];
    const fields = [...new Set(parsed.error.issues.map((issue) => issue.path[0] as PassengerField))];
    return [{ seat, number: i + 1, fields }];
  });
}

export const fillPassengerDetails = defineTool({
  place: "screen",
  description: "Fill in bus passengers in seat order. Include everyone mentioned so far; leave a field out if it is not known. Never guess a name, age or gender.",
  input: z.object({
    passengers: z.array(z.object({
      name: z.string().max(60).optional(), age: z.number().int().min(1).max(120).optional(), gender: z.enum(["female", "male", "other"]).optional(),
    })).min(1).max(6),
  }),
  run: async (input, turn) => {
    const { selection, hold, wishes } = turn.booking;
    if (selection?.kind === "movie") throw new AppError("INVALID_INPUT", "Movie tickets do not need passenger details.");
    const known = input.passengers.map((given, i): PassengerDraft => {
      const before = (hold?.seatNos[i] && turn.booking.passengers[hold.seatNos[i]]) || wishes.passengers[i] || EMPTY_PASSENGER;
      const name = given.name === undefined ? null : passengerSchema.shape.name.safeParse(given.name);
      if (name && !name.success) throw new AppError("INVALID_INPUT", `"${given.name}" is not a valid name. Use letters only.`);
      return { name: name?.data ?? before.name, age: given.age ? String(given.age) : before.age, gender: given.gender ?? before.gender };
    });
    const everyone = [...known, ...wishes.passengers.slice(known.length)];
    turn.emit({ type: "wishes", wishes: { passengers: everyone } });
    if (selection?.kind === "bus" && hold) {
      const bySeat = Object.fromEntries(hold.seatNos.flatMap((seatNo, i) => (known[i] ? [[seatNo, known[i]]] : [])));
      turn.emit({ type: "passengers", passengers: bySeat }, { type: "navigate", path: `/bus/${selection.eventId}/passengers` });
    }
    return { passengers: everyone, still_needed: hold ? missingDetails(turn.booking) : [] };
  },
});
