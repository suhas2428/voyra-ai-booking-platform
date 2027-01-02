import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb } from "@/lib/db/clients";
import { addDays } from "@/lib/domain/time";
import { getMyBookings } from "@/lib/services/bookings";
import { getBusSeats } from "@/lib/services/buses";
import { createUser, deleteUsers, TOMORROW, type TestUser } from "../support/booking-fixtures";
import { createVoiceClient } from "../support/voice-client";

/** The six conversations from the brief, with the Demo Mode brain and the real database. */
const users: TestUser[] = [];
async function newClient(options: Partial<Parameters<typeof createVoiceClient>[0]> = {}) {
  const user = await createUser("Kavya R");
  users.push(user);
  return { user, ...createVoiceClient({ user, ...options }) };
}
afterAll(() => deleteUsers(users));

const NUMBER = "98765 43210";
const BUS = "Naalaiku night Chennai la irunthu Madurai ku rendu sleeper ticket book pannu";

describe("conversation 1: a bus in Tanglish", () => {
  it("books two sleepers and reads back every detail first", async () => {
    const { user, client, say } = await newClient();
    const offer = await say(BUS);
    expect(client.path).toBe(`/bus?from=chennai&to=madurai&date=${TOMORROW}`);
    expect(client.booking.busFilters).toMatchObject({ sleeper: true, slots: ["night"] });
    expect(offer).toMatch(/sleeper ₹/);
    expect(offer.match(/la irundhu/g)!.length).toBeLessThanOrEqual(3);

    await say("first one");
    const { selection, seatNos, hold } = client.booking;
    expect(hold?.seatNos).toEqual(seatNos);
    const trip = await getBusSeats(selection!.kind === "bus" ? selection!.eventId : "", user.holderId);
    const picked = trip.seats.filter((seat) => seatNos.includes(seat.seatNo));
    expect(picked).toHaveLength(2);
    expect(picked.every((seat) => seat.category.endsWith("_berth"))).toBe(true);
    // The price that was quoted is the price of a sleeper, not of the cheapest seat.
    expect(offer).toContain(Math.min(...trip.seats.filter((s) => s.category.endsWith("_berth") && s.status !== "booked" && s.status !== "held").map((s) => s.priceInr)).toLocaleString("en-IN"));

    expect(await say("Priya 24 female, Arun 26 male")).toMatch(/WhatsApp number/);
    const readBack = await say(NUMBER);
    const total = client.booking.prepared!.summary.totalInr.toLocaleString("en-IN");
    for (const detail of ["Chennai to Madurai", "pm", ...seatNos, "Priya", "Arun", total, "+91 98765 43210"]) expect(readBack).toContain(detail);
    expect(await getMyBookings(user.db)).toHaveLength(0);

    const done = await say("seri");
    const [booking] = await getMyBookings(user.db);
    expect(done).toContain(booking!.code);
    expect(booking!.summary.whatsapp).toBe("+919876543210");
    expect(client.path).toBe(`/bookings/${booking!.code}`);
    expect(booking!.summary.seats.map((seat) => seat.passenger?.name)).toEqual(["Priya", "Arun"]);
  });
});

describe("conversation 2: a film in the middle row", () => {
  it("books three seats together", async () => {
    const { user, client, say } = await newClient();
    let offer = await say("Innaiku evening Coimbatore la oru padam, moonu ticket, middle row");
    expect(client.path).toMatch(/^\/movies\?city=coimbatore/);
    // Late at night nothing is left today, so Voyra suggests the next day instead of inventing a show.
    if (client.booking.wishes.proposedDate) offer = await say("seri");
    expect(offer).toMatch(/\d{1,2}:\d{2}/);
    expect(await say("mudhal option")).toMatch(/WhatsApp number/);
    const readBack = await say(NUMBER);
    expect(client.booking.seatNos).toHaveLength(3);
    expect(client.booking.seatNos.every((seatNo) => /^[C-H]/.test(seatNo))).toBe(true);
    expect(readBack).toContain("Kavya R");
    await say("ok");
    expect(await getMyBookings(user.db)).toHaveLength(1);
  });
});

describe("conversation 3: the best bike app", () => {
  it("compares, recommends one with a reason and says it is an estimate", async () => {
    const { user, client, say } = await newClient();
    const advice = await say("Ippo T Nagar la irunthu Guindy ku bike venum, entha app best?");
    expect(advice).toMatch(/Rapido|Uber|Ola|Namma Yatri/);
    expect(advice).toMatch(/estimate/i);
    expect(client.path).toMatch(/^\/bike\?city=chennai&pickup=chennai-t-nagar&drop=chennai-guindy/);
    expect(await say("seri")).toMatch(/WhatsApp number/);
    expect(await say("en number nine eight seven six five four three two one zero")).toMatch(/Estimated fare/);
    await say("aama");
    expect((await getMyBookings(user.db))[0]!.summary.isFareEstimated).toBe(true);
  });
});

describe("conversation 4: changing the date after choosing seats", () => {
  it("releases the old seats and keeps everything else", async () => {
    const { user, client, say } = await newClient();
    await say(BUS);
    await say("first one");
    const first = { selection: client.booking.selection, seats: client.booking.seatNos, holdId: client.booking.hold!.holdId };
    await say("Priya 24 female");
    await say("date ah naalaanaikku maathunga");
    expect(client.booking.busSearch).toEqual({ from: "chennai", to: "madurai", date: addDays(TOMORROW, 1) });
    expect(client.booking).toMatchObject({ selection: null, seatNos: [], hold: null });
    const { data: old } = await adminDb().from("seat_holds").select("id").eq("id", first.holdId);
    expect(old).toEqual([]);

    await say("first one");
    expect(client.booking.selection).not.toEqual(first.selection);
    expect(client.booking.seatNos).toHaveLength(2);
    expect(Object.values(client.booking.passengers)[0]).toEqual({ name: "Priya", age: "24", gender: "female" });
    await say("Arun 26 male 9876543210");
    await say("yes");
    expect((await getMyBookings(user.db))[0]!.summary.seats).toHaveLength(2);
  });
});

describe("conversation 5: no means no", () => {
  const upToConfirmation = async () => {
    const made = await newClient();
    await made.say("Ippo T Nagar la irunthu Guindy ku bike venum");
    await made.say("seri");
    await made.say(NUMBER);
    expect(made.conversation.getState().pending?.kind).toBe("book");
    return made;
  };
  it.each(["no", "vendam", "hmm let me think", "yes but rapido"])("books nothing on %j", async (answer) => {
    const { user, client, conversation, say } = await upToConfirmation();
    const token = conversation.getState().pending!.token;
    await say(answer);
    expect(client.confirmCalls).toBe(0);
    expect(conversation.getState().pending?.token).not.toBe(token);
    expect(await getMyBookings(user.db)).toHaveLength(0);
  });
  it("books nothing when silence ends the session and a yes comes later", async () => {
    const { user, client, conversation } = await upToConfirmation();
    conversation.dropPending();
    await conversation.confirm();
    expect(client.confirmCalls).toBe(0);
    expect(await getMyBookings(user.db)).toHaveLength(0);
  });
  it("books nothing when details changed on screen after the read-back", async () => {
    const { user, client, conversation, say } = await upToConfirmation();
    const { selection } = client.booking;
    client.booking = { ...client.booking, selection: selection?.kind === "ride" ? { ...selection, providerId: "ola" } : null };
    await say("yes");
    expect(client.confirmCalls).toBe(0);
    expect(conversation.getState().pending).toBeNull();
    expect(await getMyBookings(user.db)).toHaveLength(0);
  });
});

describe("conversation 6: cancelling the latest booking", () => {
  let made: Awaited<ReturnType<typeof newClient>>;
  beforeAll(async () => {
    made = await newClient();
    await made.say("Ippo T Nagar la irunthu Guindy ku bike venum");
    await made.say("seri");
    await made.say(NUMBER);
    await made.say("seri");
  });
  it("keeps the booking after a no, and cancels it after a yes", async () => {
    const { user, client, say } = made;
    const [code] = client.tickets;
    const question = await say("en latest booking cancel pannu");
    expect(question).toContain(code!);
    expect(question).toContain("T Nagar to Guindy");
    await say("vendam");
    expect((await getMyBookings(user.db))[0]!.status).toBe("confirmed");

    await say("cancel my latest booking");
    await say("yes");
    expect((await getMyBookings(user.db))[0]!.status).toBe("cancelled");
  });
});

describe("the WhatsApp number", () => {
  it("is asked again when digits are missing, and can be changed before the yes", async () => {
    const { user, client, conversation, say } = await newClient();
    await say("bike from T Nagar to Guindy");
    await say("yes");
    expect(await say("98765 4321")).toMatch(/all 10 digits/);
    expect(client.booking.whatsapp).toBeNull();
    expect(await say("98765 43210")).toContain("+91 98765 43210");
    const { token } = conversation.getState().pending!;
    expect(await say("change the number to 91234 56780")).toContain("+91 91234 56780");
    expect(conversation.getState().pending!.token).not.toBe(token);
    await say("yes");
    expect((await getMyBookings(user.db))[0]!.summary.whatsapp).toBe("+919123456780");
    // The next booking asks again, because it may be for someone else.
    expect(client.booking.whatsapp).toBeNull();
  });
});

describe("login and secrets", () => {
  it("opens the login page, then repeats a cancel request by itself", async () => {
    const { client, conversation, say } = await newClient({ isLoggedIn: false });
    expect(await say("cancel my latest booking please")).toMatch(/log in/i);
    expect(client.path).toBe("/login?next=/bookings");
    client.isLoggedIn = true;
    expect((await conversation.continueAfterLogin())?.displayText).toMatch(/no upcoming booking/i);
  });
  it("keeps the held seats while a guest logs in", async () => {
    const { client, conversation, say } = await newClient({ isLoggedIn: false });
    await say(BUS);
    await say("first one");
    await say("Priya 24 female, Arun 26 male");
    await say(NUMBER);
    expect(client.path).toBe("/login?next=/checkout");
    expect(client.booking.hold?.seatNos).toHaveLength(2);
    expect(conversation.isWaitingToReview()).toBe(true);
  });
  it("never accepts an OTP or a password", async () => {
    const { client, say } = await newClient();
    expect(await say("my otp is 4321")).toMatch(/do not tell me/i);
    expect(await say("my password is 9876543210")).toMatch(/do not tell me/i);
    expect(client.booking.whatsapp).toBeNull();
  });
});
