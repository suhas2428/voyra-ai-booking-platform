import { userDb } from "@/lib/db/clients";
import { getMyBooking, getSharedBooking } from "@/lib/services/bookings";
import { toResult } from "@/lib/services/errors";
import { requireCustomer } from "@/lib/services/session";
import { isValidTicketKey } from "@/lib/tickets/link";
import { createTicketPdf, ticketFileName } from "@/lib/tickets/pdf";

/** The ticket as a PDF, for its owner or for anyone with the signed link from the WhatsApp message. */
export async function GET(request: Request, { params }: RouteContext<"/tickets/[code]">): Promise<Response> {
  const { code } = await params;
  const query = new URL(request.url).searchParams;
  const key = query.get("key");
  const result = await toResult(async () => {
    const hasKey = key !== null && isValidTicketKey(code, key);
    if (!hasKey) await requireCustomer();
    const booking = hasKey ? await getSharedBooking(code) : await getMyBooking(await userDb(), code);
    return { pdf: await createTicketPdf(booking), fileName: ticketFileName(booking.code) };
  });
  if (!result.ok) {
    return new Response("This ticket link does not work. It may have expired. Log in to VOYRA to see your bookings.", {
      status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" },
    });
  }
  const { pdf, fileName } = result.data;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${query.has("download") ? "attachment" : "inline"}; filename="${fileName}"`,
      // A ticket holds names, so shared caches and search engines must not keep it.
      "cache-control": "private, no-store", "x-robots-tag": "noindex",
    },
  });
}
