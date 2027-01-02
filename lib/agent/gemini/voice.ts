import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { SpeechLanguage } from "../language";
import { hideSpokenPhone } from "../pronounce";
import { tryModels, type GeminiSettings } from "./client";

export const speechRequestSchema = z.object({ text: z.string().trim().min(1).max(1500), language: z.enum(["ta-IN", "en-IN"]) });
type SpeechRequest = z.output<typeof speechRequestSchema>;

/** One voice for both languages, so Voyra always sounds like the same person. Google calls it "Warm". */
const VOICE = "Sulafat";
/** How to speak. Google reads only the text aloud, never this. */
const STYLE: Record<SpeechLanguage, string> = {
  "ta-IN": "A friendly native Tamil speaker from Tamil Nadu on a phone call. Everyday spoken Tamil, warm and clear, at a normal talking pace.",
  "en-IN": "A friendly Indian English speaker on a phone call. Warm and clear, at a normal talking pace. Indian names are pronounced the Indian way.",
};
const FIRST_SOUND_MS = 4_500;

/**
 * Streams raw sound (16-bit, mono, 24,000 samples a second) while Gemini is
 * still speaking, so the answer starts quickly. The free plan allows only a few
 * answers a minute from each voice model, so there is a second one.
 */
export function streamSpeech(request: SpeechRequest, settings: GeminiSettings, signal: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  const { model, backupModel } = settings;
  return tryModels(backupModel ? [model, backupModel] : [model], "voice", (chosen) => startSpeech(request, { ...settings, model: chosen }, signal));
}

/** Waits for the first piece of sound, which means that a failure becomes an error and not silence. */
async function startSpeech({ text, language }: SpeechRequest, { apiKey, model, baseUrl }: GeminiSettings, signal: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  // The voice models are only in the beta version of the API.
  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta", ...(baseUrl ? { baseUrl } : {}) } });
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), FIRST_SOUND_MS);
  signal.addEventListener("abort", () => stop.abort(), { once: true });

  async function* sounds(): AsyncGenerator<Uint8Array> {
    const stream = await ai.interactions.create({
      model, stream: true, store: false,
      input: [{ type: "user_input", content: [{
        type: "text", text: hideSpokenPhone(text, language), annotations: [{ type: "speech_metadata", style: STYLE[language] }],
      }] }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: VOICE }] },
    }, { maxRetries: 0, signal: stop.signal });
    for await (const event of stream) {
      if (event.event_type === "step.delta" && event.delta.type === "audio" && event.delta.data) yield Buffer.from(event.delta.data, "base64");
    }
  }

  const pieces = sounds();
  try {
    const first = await pieces.next();
    if (first.done) throw new Error("No sound came back.");
    return new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(first.value),
      pull: async (controller) => {
        const next = await pieces.next();
        if (next.done) controller.close();
        else controller.enqueue(next.value);
      },
      cancel: () => stop.abort(),
    });
  } finally {
    clearTimeout(timer);
  }
}
