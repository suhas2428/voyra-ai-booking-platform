import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/tickets/[code]/route";
import { adminDb } from "@/lib/db/clients";
import { confirmBooking, confirmCancellation, getMyBooking, prepareBooking, prepareCancellation } from "@/lib/services/bookings";
import { deliverTicket, getTicketDelivery } from "@/lib/services/ticket-delivery";
import { isValidTicketKey, ticketPdfUrl } from "@/lib/tickets/link";
import { createUser, deleteUsers, type TestUser } from "../support/booking-fixtures";
import { startFakeWhatsApp } from "../support/fake-whatsapp";

/** The real database and the real sending code, with a pretend server in place of Meta's. */
let whatsapp: Awaited<ReturnType<typeof startFakeWhatsApp>>;
let asha: TestUser;
let bala: TestUser;

vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], set: () => undefined }) }));

beforeAll(async () => {
  whatsapp = await startFakeWhatsApp();
  // The settings are read once, on first use, so they must be set before any service runs.
  Object.assign(process.env, { WHATSAPP_ACCESS_TOKEN: "test-token", WHATSAPP_PHONE_NUMBER_ID: "555", WHATSAPP_TEMPLATE: "voyra_ticket", WHATSAPP_BASE_URL: whatsapp.url });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  [asha, bala] = await Promise.all([createUser("Asha Raman"), createUser("Bala Kumar")]);
});
beforeEach(() => whatsapp.answerWith(null));
afterAll(async () => { await whatsapp.stop(); await deleteUsers([asha, bala]); });

let lastNumber = 0;
const newNumber = () => `9${Date.now().toString().slice(-7)}${String(lastNumber++ % 100).padStart(2, "0")}`;

async function bookRide(user: TestUser, number = newNumber()) {
  const when = new Date(Date.now() + 5.5 * 3_600_000 + 2 * 3_600_000).toISOString().slice(0, 16);
  const prepared = await prepareBooking({ kind: "ride", whatsapp: number, city: "chennai", pickup: "chennai-t-nagar", drop: "chennai-guindy", when, providerId: "rapido" }, user);
  return { code: (await confirmBooking(prepared.token, user.userId)).code, phone: `+91${number}` };
}
const deliveryOf = async (user: TestUser, code: string) => getTicketDelivery(user.db, await getMyBooking(user.db, code));
const open = (url: string) => GET(new Request(url), { params: Promise.resolve({ code: new URL(url).pathname.split("/").at(-1)! }) });

describe("sending the ticket", () => {
  it("uploads the PDF and sends it with the approved template", async () => {
    const { code, phone } = await bookRide(asha);
    expect(await deliveryOf(asha, code)).toMatchObject({ status: "sending", phone });
    await deliverTicket(code, asha.userId);

    const [upload, message] = whatsapp.seen;
    expect(upload).toMatchObject({ path: "/v26.0/555/media", authorization: "Bearer test-token" });
    expect(upload!.contentType).toMatch(/^multipart\/form-data/);
    expect(upload!.body.includes("%PDF-")).toBe(true);
    expect(upload!.body.includes(`filename="VOYRA-ticket-${code}.pdf"`)).toBe(true);
    expect(message!.path).toBe("/v26.0/555/messages");
    expect(whatsapp.messages()[0]).toMatchObject({
      messaging_product: "whatsapp", to: phone.slice(1), type: "template",
      template: {
        name: "voyra_ticket", language: { code: "en" },
        components: [
          { type: "header", parameters: [{ type: "document", document: { id: "media-1", filename: `VOYRA-ticket-${code}.pdf` } }] },
          { type: "body", parameters: [{ text: "Asha Raman" }, { text: "T Nagar to Guindy" }, {}, { text: code }] },
        ],
      },
    });
    expect(await deliveryOf(asha, code)).toMatchObject({ status: "sent", canRetry: false });
  });

  it("sends one message when asked ten times at once", async () => {
    const { code } = await bookRide(asha);
    await Promise.all(Array.from({ length: 10 }, () => deliverTicket(code, asha.userId)));
    await deliverTicket(code, asha.userId);
    expect(whatsapp.messages()).toHaveLength(1);
  });

  it("explains a refusal, allows three tries and keeps the booking", async () => {
    const { code } = await bookRide(asha);
    whatsapp.answerWith({ status: 400, code: 131030, message: "Recipient phone number not in allowed list" });
    await deliverTicket(code, asha.userId);
    const failed = await deliveryOf(asha, code);
    expect(failed).toMatchObject({ status: "failed", canRetry: true });
    expect(failed.message).toMatch(/test mode/);
    await deliverTicket(code, asha.userId);
    await deliverTicket(code, asha.userId);
    expect(await deliveryOf(asha, code)).toMatchObject({ status: "failed", canRetry: false });
    const callsSoFar = whatsapp.seen.length;
    await deliverTicket(code, asha.userId);
    expect(whatsapp.seen).toHaveLength(callsSoFar);
    expect((await getMyBooking(asha.db, code)).status).toBe("confirmed");
  });

  it("succeeds on a second try", async () => {
    const { code } = await bookRide(asha);
    whatsapp.answerWith({ status: 500, code: 1, message: "Try later" });
    await deliverTicket(code, asha.userId);
    whatsapp.answerWith(null);
    await deliverTicket(code, asha.userId);
    expect(await deliveryOf(asha, code)).toMatchObject({ status: "sent" });
  });

  it("does not send a cancelled ticket or someone else's ticket", async () => {
    const { code } = await bookRide(asha);
    await expect(deliverTicket(code, bala.userId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await confirmCancellation((await prepareCancellation(code, asha.userId)).token, asha.userId);
    await deliverTicket(code, asha.userId);
    expect(whatsapp.seen).toHaveLength(0);
  });

  it("stops after ten tickets to one number in a day", async () => {
    const number = newNumber();
    const { code } = await bookRide(bala, number);
    const { data: bookings } = await adminDb().from("bookings").select("id").eq("user_id", asha.userId).limit(1);
    expect(bookings).toHaveLength(1);
    for (let i = 0; i < 10; i++) {
      const extra = await bookRide(asha, number);
      const { data } = await adminDb().from("bookings").select("id").eq("code", extra.code).single();
      await adminDb().from("ticket_deliveries").insert({ booking_id: data!.id, user_id: asha.userId, phone: `+91${number}`, status: "sent" });
    }
    await expect(deliverTicket(code, bala.userId)).rejects.toMatchObject({ code: "TOO_MANY_MESSAGES" });
    expect(whatsapp.seen).toHaveLength(0);
  });

  it("keeps deliveries private", async () => {
    const mine = await asha.db.from("ticket_deliveries").select("phone");
    expect(mine.data!.length).toBeGreaterThan(0);
    expect((await bala.db.from("ticket_deliveries").select("phone").eq("user_id", asha.userId)).data).toEqual([]);
    expect((await asha.db.from("ticket_deliveries").update({ status: "failed" }).eq("user_id", asha.userId)).error).not.toBeNull();
    expect((await asha.db.rpc("claim_ticket_delivery", { p_code: "VYRAAAAAA", p_user_id: bala.userId })).error).not.toBeNull();
  });
});

describe("the link to the PDF", () => {
  it("opens the ticket without a login, and is part of the typed WhatsApp message", async () => {
    const { code, phone } = await bookRide(asha);
    const { chatUrl } = await deliveryOf(asha, code);
    expect(chatUrl).toMatch(new RegExp(`^https://wa\\.me/${phone.slice(1)}\\?text=`));
    const text = new URL(chatUrl).searchParams.get("text")!;
    expect(text).toContain(ticketPdfUrl(code));

    const response = await open(ticketPdfUrl(code));
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("refuses a wrong key, another ticket's key, no key and an old trip", async () => {
    const [one, two] = [await bookRide(asha), await bookRide(asha)];
    const url = new URL(ticketPdfUrl(one.code));
    expect(isValidTicketKey(two.code, url.searchParams.get("key")!)).toBe(false);
    for (const query of ["?key=wrong", "?key=", "", new URL(ticketPdfUrl(two.code)).search]) {
      expect((await open(`${url.origin}${url.pathname}${query}`)).status).toBe(404);
    }
    const { data } = await adminDb().from("bookings").select("summary").eq("code", one.code).single();
    await adminDb().from("bookings").update({ summary: { ...(data!.summary as object), endsAt: "2020-01-01T00:00:00Z" } }).eq("code", one.code);
    expect((await open(url.href)).status).toBe(404);
  });
});
