import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

export interface FakeCall { name: string; arguments: Record<string, unknown> }
/** One answer of the pretend model: tool calls, plain text or an HTTP error. */
export type FakeAnswer = FakeCall[] | { text: string } | { status: number } | { sound: string[] };
export interface SeenRequest { headers: IncomingMessage["headers"]; body: { input: Record<string, unknown>[]; [key: string]: unknown } }

export const reply = (text: string): FakeCall[] => [{ name: "reply", arguments: { display_text: text, speech_text: text } }];

/**
 * A small HTTP server that speaks the Interactions API format. The real
 * Google SDK talks to it, so requests, errors and retries are exercised for
 * real. It does not show how well the real model understands people.
 */
export async function startFakeGemini() {
  const seen: SeenRequest[] = [];
  let script: (FakeAnswer | ((request: SeenRequest) => FakeAnswer))[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const current: SeenRequest = { headers: request.headers, body: JSON.parse(Buffer.concat(chunks).toString()) };
      seen.push(current);
      const next = script.shift() ?? { text: "The script has ended." };
      const answer = typeof next === "function" ? next(current) : next;
      response.setHeader("content-type", "application/json");
      if ("status" in answer) {
        response.statusCode = answer.status;
        response.end(JSON.stringify({ error: { code: answer.status, status: "RESOURCE_EXHAUSTED", message: "Quota", details: [{ retryDelay: "0.1s" }] } }));
        return;
      }
      if ("sound" in answer) {
        response.setHeader("content-type", "text/event-stream");
        for (const data of answer.sound) response.write(`event: step.delta\ndata: ${JSON.stringify({ event_type: "step.delta", index: 0, delta: { type: "audio", data, mime_type: "audio/l16" } })}\n\n`);
        response.end();
        return;
      }
      const steps = "text" in answer
        ? [{ type: "model_output", content: [{ type: "text", text: answer.text }] }]
        : [{ type: "thought", signature: `signature-${seen.length}` }, ...answer.map((call, i) => ({ type: "function_call", id: `call-${seen.length}-${i}`, ...call }))];
      response.end(JSON.stringify({ id: `i${seen.length}`, object: "interaction", status: "completed", model: "fake", steps }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    settings: { apiKey: "test-key", model: "gemini-3.8-flash", baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}` },
    seen,
    play: (answers: typeof script) => { seen.length = 0; script = answers; },
    stop: () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}

/** Reads the latest result of a tool from a request, as the model would. */
export function resultOf<T>(request: SeenRequest, name: string): T {
  const step = request.body.input.filter((s) => s.type === "function_result" && s.name === name).at(-1);
  if (!step) throw new Error(`No result of ${name} was sent back.`);
  return JSON.parse(String(step.result)) as T;
}
