import { speechRequestSchema, streamSpeech } from "@/lib/agent/gemini/voice";
import { GeminiUnavailable } from "@/lib/agent/gemini/client";
import { isTooFast } from "@/lib/agent/rate-limit";
import { voiceSettings } from "@/lib/env";
import { callerOf, readJson, refuseOutsiders } from "@/lib/http";

export const maxDuration = 60;
const MAX_BODY_LENGTH = 8_000;

/** Turns one answer into sound. On any failure the browser uses the device's own voice. */
export async function POST(request: Request): Promise<Response> {
  const refusal = refuseOutsiders(request);
  if (refusal) return refusal;
  const settings = voiceSettings();
  if (!settings) return new Response(null, { status: 404 });
  const parsed = speechRequestSchema.safeParse(await readJson(request, MAX_BODY_LENGTH));
  if (!parsed.success) return new Response(null, { status: 400 });
  if (isTooFast(`voice ${callerOf(request)}`)) return new Response(null, { status: 429 });
  try {
    const sound = await streamSpeech(parsed.data, settings, request.signal);
    return new Response(sound, { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
  } catch (error) {
    if (!(error instanceof GeminiUnavailable)) throw error;
    return new Response(null, { status: error.reason === "rate-limit" ? 429 : 503 });
  }
}
