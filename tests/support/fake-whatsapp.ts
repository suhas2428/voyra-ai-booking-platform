import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

export interface SeenCall { path: string; authorization: string | undefined; contentType: string; body: Buffer }

/** A small HTTP server that answers like Meta's WhatsApp Cloud API. No real message is ever sent. */
export async function startFakeWhatsApp() {
  const seen: SeenCall[] = [];
  let refusal: { status: number; code: number; message: string } | null = null;
  const server = createServer(async (request: IncomingMessage, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const path = request.url ?? "";
    seen.push({ path, authorization: request.headers.authorization, contentType: request.headers["content-type"] ?? "", body: Buffer.concat(chunks) });
    response.setHeader("content-type", "application/json");
    if (refusal) {
      response.statusCode = refusal.status;
      response.end(JSON.stringify({ error: { code: refusal.code, message: refusal.message, type: "OAuthException" } }));
      return;
    }
    response.end(JSON.stringify(path.endsWith("/media") ? { id: "media-1" } : { messaging_product: "whatsapp", messages: [{ id: `wamid.${seen.length}` }] }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    seen,
    messages: () => seen.filter((call) => call.path.endsWith("/messages")).map((call) => JSON.parse(call.body.toString()) as Record<string, unknown>),
    answerWith: (next: typeof refusal) => { seen.length = 0; refusal = next; },
    stop: () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}
