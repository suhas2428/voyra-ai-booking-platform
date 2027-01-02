import "server-only";
import { GoogleGenAI, type Interactions } from "@google/genai";

export type Step = Interactions.Step;
export type GeminiTool = Interactions.Function;

export interface GeminiSettings {
  apiKey: string;
  model: string;
  /** A lighter model for the second try. Google limits each model separately. */
  backupModel?: string | undefined;
  /** Only tests change this. */
  baseUrl?: string | undefined;
}

/** Gemini could not answer. The details are in the server log, never on screen. */
export class GeminiUnavailable extends Error {
  constructor(readonly reason: "rate-limit" | "setup" | "offline") {
    super(`Gemini unavailable: ${reason}`);
    this.name = "GeminiUnavailable";
  }
}

/** A person waits for the answer, so a slow model counts as a busy one. */
const TIMEOUT_MS = 9_000;
/** A busy model is left alone for a while, so the next sentences do not wait for it again. */
const REST_MS = 60_000;
const restsUntil = new Map<string, number>();

function statusOf(error: unknown): number | null {
  if (typeof error !== "object" || error === null) return null;
  const { status, statusCode } = error as { status?: unknown; statusCode?: unknown };
  return typeof status === "number" ? status : typeof statusCode === "number" ? statusCode : null;
}

/** Too many requests, a server problem or no answer in time. A wrong key is not temporary. */
const isTemporary = (status: number | null) => status === null || status === 404 || status === 429 || status >= 500;

/** Writes the details to the server log and returns an error that is safe to handle. */
export function toUnavailable(error: unknown, part: string): GeminiUnavailable {
  const status = statusOf(error);
  console.error(`[gemini ${part}]`, status ?? "no status", error instanceof Error ? error.message.slice(0, 300) : "");
  return new GeminiUnavailable(status === 429 ? "rate-limit" : status !== null && status < 500 ? "setup" : "offline");
}

export function createGemini({ apiKey, model, backupModel, baseUrl }: GeminiSettings) {
  const ai = new GoogleGenAI({ apiKey, ...(baseUrl ? { httpOptions: { baseUrl } } : {}) });

  async function send(chosen: string, input: Step[], systemInstruction: string, tools: GeminiTool[], allowedTools: string[]) {
    return ai.interactions.create({
      model: chosen, input, tools,
      system_instruction: systemInstruction,
      // Google does not keep the conversation; this app sends what is needed each time.
      store: false,
      generation_config: { thinking_level: "low", tool_choice: { allowed_tools: { mode: "any", tools: allowedTools } } },
      // The SDK would retry several times by itself. VOYRA retries exactly once, below.
    }, { timeout: TIMEOUT_MS, maxRetries: 0 });
  }

  /** Tries the main model, then the lighter one. Models that were busy a moment ago are skipped. */
  return async function ask(input: Step[], systemInstruction: string, tools: GeminiTool[], allowedTools: string[]): Promise<Step[]> {
    const awake = [model, backupModel ?? model].filter((name) => (restsUntil.get(name) ?? 0) <= Date.now());
    let problem = new GeminiUnavailable("offline");
    for (const chosen of awake) {
      try {
        return (await send(chosen, input, systemInstruction, tools, allowedTools)).steps ?? [];
      } catch (error) {
        problem = toUnavailable(error, `answer ${chosen}`);
        if (!isTemporary(statusOf(error))) break;
        restsUntil.set(chosen, Date.now() + REST_MS);
      }
    }
    throw problem;
  };
}
