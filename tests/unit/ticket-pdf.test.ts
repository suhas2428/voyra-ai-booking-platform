import { describe, expect, it } from "vitest";
import { createTicketPdf } from "@/lib/tickets/pdf";
import { SAMPLE_BOOKINGS } from "../support/sample-bookings";

const pagesOf = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length;
const heightOf = (pdf: Buffer) => Number(pdf.toString("latin1").match(/\/MediaBox \[0 0 420 ([\d.]+)\]/)?.[1]);

describe("the PDF ticket", () => {
  it.each(Object.entries(SAMPLE_BOOKINGS))("draws a %s ticket on one small page", async (_name, booking) => {
    const pdf = await createTicketPdf(booking);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pagesOf(pdf)).toBe(1);
    expect(pdf.length).toBeLessThan(200_000);
  });
  it("grows for six passengers instead of using a second page", async () => {
    expect(heightOf(await createTicketPdf(SAMPLE_BOOKINGS.bus))).toBe(595);
    expect(heightOf(await createTicketPdf(SAMPLE_BOOKINGS.fullBus))).toBeGreaterThan(595);
  });
});
