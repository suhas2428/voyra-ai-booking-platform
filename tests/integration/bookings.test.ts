import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, publicDb } from "@/lib/db/clients";
import type { Customer } from "@/lib/services/bookings";
import {
  confirmBooking, confirmCancellation, getMyBooking, getMyBookings, prepareBooking, prepareCancellation,
} from "@/lib/services/bookings";
import { getBusSeats } from "@/lib/services/buses";
import { holdSeats } from "@/lib/services/holds";
import type { PrepareBookingInput } from "@/lib/validation/schemas";
import { createUser, deleteUsers, expireHold, findBus, findShow, IN_THREE_DAYS, type TestUser } from "../support/booking-fixtures";

let asha: TestUser;
let bala: TestUser;

beforeAll(async () => {
  [asha, bala] = await Promise.all([createUser("Asha Raman"), createUser("Bala Kumar")]);
});
afterAll(() => deleteUsers([asha, bala]));

const failsWith = (code: string) => expect.objectContaining({ code });

async function holdOnBus(customer: Customer, seatCount: number, date?: string) {
  const bus = await findBus(seatCount, date);
  const seatNos = bus.free.slice(0, seatCount);
  const hold = await holdSeats({ kind: "bus", eventId: bus.id, seatNos }, customer.holderId);
  const request: PrepareBookingInput = {
    kind: "bus", whatsapp: "98765 43210", holdId: hold.holdId, boardingId: bus.boardingPoints[0]!.id, droppingId: bus.droppingPoints[0]!.id,
    passengers: seatNos.map((seatNo, i) => ({ seatNo, name: `Passenger ${"ABCDEF"[i]}`, age: 30 + i, gender: "female" })),
  };
  return { bus, seatNos, hold, request };
}

describe("one seat, many people", () => {
  it("gives a seat to exactly one of 20 people who ask at the same moment", async () => {
    const bus = await findBus(1);
    const seatNo = bus.free[0]!;
    const holders = Array.from({ length: 20 }, () => randomUUID());
    const attempts = await Promise.allSettled(
      holders.map((holder) => holdSeats({ kind: "bus", eventId: bus.id, seatNos: [seatNo] }, holder)));

    const losers = attempts.filter((a) => a.status === "rejected");
    expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(1);
    expect(losers).toHaveLength(19);
    for (const loser of losers) expect(loser.reason).toEqual(failsWith("SEATS_TAKEN"));

    await adminDb().from("seat_holds").delete().in("holder_id", holders);
  });

  it("holds all seats or none when only one of them is taken", async () => {
    const show = await findShow(3);
    const [a, b, c] = show.free as [string, string, string];
    await holdSeats({ kind: "movie", eventId: show.id, seatNos: [b] }, asha.holderId);
    await expect(holdSeats({ kind: "movie", eventId: show.id, seatNos: [a, b, c] }, bala.holderId))
      .rejects.toEqual(failsWith("SEATS_TAKEN"));
    const { count } = await adminDb().from("seat_claims").select("*", { count: "exact", head: true })
      .eq("show_id", show.id).in("seat_no", [a, c]);
    expect(count).toBe(0);
  });

  it("is enforced by the database itself, not only by our code", async () => {
    const bus = await findBus(1);
    const sold = bus.seats.find((s) => s.status === "booked")!;
    const { error } = await adminDb().from("seat_claims")
      .insert({ trip_id: bus.id, seat_no: sold.seatNo, state: "booked" });
    expect(error?.code).toBe("23505");
    expect(error?.message).toContain("one_claim_per_trip_seat");
  });
});

describe("seat holds", () => {
  it("shows a held seat as mine to me and as held to others", async () => {
    const { bus, seatNos } = await holdOnBus(asha, 2);
    const statusFor = async (holder: string) =>
      (await getBusSeats(bus.id, holder)).seats.find((s) => s.seatNo === seatNos[0])?.status;
    expect(await statusFor(asha.holderId)).toBe("yours");
    expect(await statusFor(bala.holderId)).toBe("held");
  });

  it("lasts 5 minutes and frees the seats when it expires", async () => {
    const { bus, seatNos, hold, request } = await holdOnBus(asha, 2);
    const seconds = (Date.parse(hold.expiresAt) - Date.parse(hold.serverNow)) / 1000;
    expect(seconds).toBeGreaterThan(295);
    expect(seconds).toBeLessThanOrEqual(301);

    await expireHold(hold.holdId);
    await expect(prepareBooking(request, asha)).rejects.toEqual(failsWith("HOLD_EXPIRED"));
    await expect(holdSeats({ kind: "bus", eventId: bus.id, seatNos }, bala.holderId)).resolves.toBeTruthy();
  });

  it("refuses to confirm when the hold expired after the review", async () => {
    const { hold, request } = await holdOnBus(asha, 1);
    const prepared = await prepareBooking(request, asha);
    await expireHold(hold.holdId);
    await expect(confirmBooking(prepared.token, asha.userId)).rejects.toEqual(failsWith("HOLD_EXPIRED"));
  });

  it("releases the old seats when the same person picks another bus", async () => {
    const first = await holdOnBus(asha, 1);
    await holdOnBus(asha, 1, IN_THREE_DAYS);
    const seat = (await getBusSeats(first.bus.id, null)).seats.find((s) => s.seatNo === first.seatNos[0]);
    expect(seat?.status).toBe("available");
  });

  it("rejects seats that do not exist and trips that have left", async () => {
    const bus = await findBus(1);
    await expect(holdSeats({ kind: "bus", eventId: bus.id, seatNos: ["Z99"] }, asha.holderId))
      .rejects.toEqual(failsWith("INVALID_INPUT"));
    const past = { id: randomUUID(), route_id: "chennai-madurai", operator_id: "nila-travels", layout_id: "sleeper-2-1",
      bus_type: "AC Sleeper", is_ac: true, is_sleeper: true, base_fare_inr: 500,
      departs_at: new Date(Date.now() - 60_000).toISOString(), arrives_at: new Date(Date.now() + 3_600_000).toISOString() };
    await adminDb().from("bus_trips").insert(past);
    await expect(holdSeats({ kind: "bus", eventId: past.id, seatNos: ["L1"] }, asha.holderId))
      .rejects.toEqual(failsWith("DEPARTED"));
    await adminDb().from("bus_trips").delete().eq("id", past.id);
  });
});

describe("booking", () => {
  it("books a bus with server prices, and repeated confirms give one booking", async () => {
    const { bus, seatNos, request } = await holdOnBus(asha, 2);
    const prepared = await prepareBooking(request, asha);
    const expected = bus.seats.filter((s) => seatNos.includes(s.seatNo)).reduce((sum, s) => sum + s.priceInr, 0);
    expect(prepared.summary.subtotalInr).toBe(expected);

    const before = (await getMyBookings(asha.db)).length;
    const clicks = await Promise.all(Array.from({ length: 5 }, () => confirmBooking(prepared.token, asha.userId)));
    expect(new Set(clicks.map((c) => c.code)).size).toBe(1);
    expect(await getMyBookings(asha.db)).toHaveLength(before + 1);

    const { data: rows } = await asha.db.from("booking_seats").select("seat_no, passenger_name, price_inr").in("seat_no", seatNos);
    expect(rows).toHaveLength(2);
    expect(rows?.every((r) => r.passenger_name?.startsWith("Passenger"))).toBe(true);
  });

  it("books a show and a ride", async () => {
    const show = await findShow(2);
    const hold = await holdSeats({ kind: "movie", eventId: show.id, seatNos: show.free.slice(0, 2) }, bala.holderId);
    const film = await prepareBooking({ kind: "movie", whatsapp: "+91 98765 43210", holdId: hold.holdId }, bala);
    const filmBooking = await confirmBooking(film.token, bala.userId);
    expect((await getMyBooking(bala.db, filmBooking.code)).summary.title).toBe("Kadaisi Bus");

    const ride = await prepareBooking({
      kind: "ride", whatsapp: "9876543210", city: "chennai", pickup: "chennai-t-nagar", drop: "chennai-guindy", when: "now", providerId: "rapido",
    }, bala);
    expect(ride.summary.isFareEstimated).toBe(true);
    const booked = await getMyBooking(bala.db, (await confirmBooking(ride.token, bala.userId)).code);
    expect(booked).toMatchObject({ kind: "ride", status: "confirmed", isUpcoming: true });
  });

  it("needs a passenger for every held seat", async () => {
    const { request } = await holdOnBus(asha, 2);
    if (request.kind !== "bus") throw new Error("unreachable");
    await expect(prepareBooking({ ...request, passengers: request.passengers.slice(0, 1) }, asha))
      .rejects.toEqual(failsWith("INVALID_INPUT"));
  });

  it("rejects another person's token, an expired token and a made-up token", async () => {
    const { request } = await holdOnBus(asha, 1);
    const prepared = await prepareBooking(request, asha);
    await expect(confirmBooking(prepared.token, bala.userId)).rejects.toEqual(failsWith("TOKEN_INVALID"));
    await expect(confirmBooking("x".repeat(43), asha.userId)).rejects.toEqual(failsWith("TOKEN_INVALID"));
    await adminDb().from("booking_intents").update({ expires_at: new Date(Date.now() - 1000).toISOString() })
      .eq("user_id", asha.userId).is("used_at", null);
    await expect(confirmBooking(prepared.token, asha.userId)).rejects.toEqual(failsWith("TOKEN_EXPIRED"));
  });

  it("cannot prepare a booking with someone else's hold", async () => {
    const { request } = await holdOnBus(asha, 1);
    await expect(prepareBooking(request, bala)).rejects.toEqual(failsWith("HOLD_EXPIRED"));
  });
});

describe("cancellation", () => {
  it("needs its own token, refunds by policy, frees the seat, and is safe to repeat", async () => {
    const { bus, seatNos, request } = await holdOnBus(asha, 1, IN_THREE_DAYS);
    const prepared = await prepareBooking(request, asha);
    const { code } = await confirmBooking(prepared.token, asha.userId);

    await expect(confirmCancellation(prepared.token, asha.userId)).rejects.toEqual(failsWith("TOKEN_INVALID"));
    await expect(prepareCancellation(code, bala.userId)).rejects.toEqual(failsWith("NOT_FOUND"));

    const cancel = await prepareCancellation(code, asha.userId);
    expect(cancel.refundInr).toBe(Math.floor(prepared.summary.totalInr * 0.9));
    expect((await getMyBooking(asha.db, code)).status).toBe("confirmed");

    const first = await confirmCancellation(cancel.token, asha.userId);
    expect(await confirmCancellation(cancel.token, asha.userId)).toEqual(first);
    expect(await getMyBooking(asha.db, code)).toMatchObject({ status: "cancelled", refundInr: cancel.refundInr });
    await expect(prepareCancellation(code, asha.userId)).rejects.toEqual(failsWith("ALREADY_CANCELLED"));

    const seat = (await getBusSeats(bus.id, null)).seats.find((s) => s.seatNo === seatNos[0]);
    expect(seat?.status).toBe("available");
  });
});

describe("row level security", () => {
  it("lets people read only their own bookings", async () => {
    const mine = await getMyBookings(asha.db);
    expect(mine.length).toBeGreaterThan(0);
    await expect(getMyBooking(bala.db, mine[0]!.code)).rejects.toEqual(failsWith("NOT_FOUND"));
    const { data } = await bala.db.from("bookings").select("user_id");
    expect(data?.every((row) => row.user_id === bala.userId)).toBe(true);
  });

  it("stops browsers from writing, reading holds or running booking functions", async () => {
    const blocked = await Promise.all([
      asha.db.from("bookings").update({ total_inr: 0 }).eq("user_id", asha.userId),
      asha.db.from("seat_claims").select("*"),
      asha.db.from("booking_intents").select("*"),
      asha.db.from("seat_holds").select("*"),
      asha.db.rpc("release_hold", { p_holder_id: bala.holderId }),
      asha.db.rpc("confirm_booking", { p_token_hash: "x", p_user_id: bala.userId }),
      publicDb().from("bookings").select("*"),
      publicDb().from("cities").insert({ id: "x", name: "x", name_ta: "x", state: "x", lat: 0, lng: 0 }),
    ]);
    for (const { error } of blocked) expect(error?.code).toBe("42501");
  });
});
