import "server-only";
import { GoogleGenAI, type Interactions } from "@google/genai";

export type Step = Interactions.Step;
export type GeminiTool = Interactions.Function;

export interface GeminiSettings { apiKey: string; model: string; /** Only tests change this. */ baseUrl?: string | undefined }

/** Gemini could not answer. The details are in the server log, never on screen. */
export class GeminiUnavailable extends Error {
  constructor(readonly reason: "rate-limit" | "setup" | "offline") {
    super(`Gemini unavailable: ${reason}`);
    this.name = "GeminiUnavailable";
  }
}

const TIMEOUT_MS = 20_000;
const RETRY_WAIT_MS = 1_000;
const LONGEST_WAIT_MS = 4_000;

function statusOf(error: unknown): number | null {
  if (typeof error !== "object" || error === null) return null;
  const { status, statusCode } = error as { status?: unknown; statusCode?: unknown };
  return typeof status === "number" ? status : typeof statusCode === "number" ? statusCode : null;
}

/** Google says how long to wait inside the error, for example "retryDelay": "2s". */
function retryDelayOf(error: unknown): number {
  const seconds = /retryDelay[^\d]{1,6}(\d+(?:\.\d+)?)s/.exec(JSON.stringify(error) + String(error))?.[1];
  return Math.min(seconds ? Number(seconds) * 1000 : RETRY_WAIT_MS, LONGEST_WAIT_MS);
}

const isTemporary = (status: number | null) => status === 429 || (status !== null && status >= 500);

/** Writes the details to the server log and returns an error that is safe to handle. */
export function toUnavailable(error: unknown, part: string): GeminiUnavailable {
  const status = statusOf(error);
  console.error(`[gemini ${part}]`, status ?? "no status", error instanceof Error ? error.message.slice(0, 300) : "");
  return new GeminiUnavailable(status === 429 ? "rate-limit" : status !== null && status < 500 ? "setup" : "offline");
}

export function createGemini({ apiKey, model, baseUrl }: GeminiSettings) {
  const ai = new GoogleGenAI({ apiKey, ...(baseUrl ? { httpOptions: { baseUrl } } : {}) });

  async function send(input: Step[], systemInstruction: string, tools: GeminiTool[], allowedTools: string[]) {
    return ai.interactions.create({
      model, input, tools,
      system_instruction: systemInstruction,
      // Google does not keep the conversation; this app sends what is needed each time.
      store: false,
      generation_config: { thinking_level: "low", tool_choice: { allowed_tools: { mode: "any", tools: allowedTools } } },
      // The SDK would retry several times by itself. VOYRA retries exactly once, below.
    }, { timeout: TIMEOUT_MS, maxRetries: 0 });
  }

  /** Sends one request. A rate limit or server error is tried once more. */
  return async function ask(...args: Parameters<typeof send>): Promise<Step[]> {
    for (let attempt = 1; ; attempt++) {
      try {
        return (await send(...args)).steps ?? [];
      } catch (error) {
        const unavailable = toUnavailable(error, "answer");
        if (isTemporary(statusOf(error)) && attempt === 1) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayOf(error)));
          continue;
        }
        throw unavailable;
      }
    }
  };
}
