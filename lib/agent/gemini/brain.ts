import "server-only";
import { z } from "zod";
import type { TurnContext } from "../context";
import type { Style } from "../language";
import { TOOLS, type ToolRunner } from "../tools";
import type { TurnRequest } from "../types";
import { createGemini, GeminiUnavailable, type GeminiSettings, type GeminiTool, type Step } from "./client";
import { findProblem } from "./guard";
import { buildContext, SYSTEM_INSTRUCTION } from "./prompt";

const REPLY = "reply";
const replySchema = z.object({
  display_text: z.string().trim().min(1).max(600).describe("Shown on screen"),
  speech_text: z.string().trim().min(1).max(600).describe("Read aloud"),
  english_text: z.string().trim().max(600).optional().describe("The same message in simple English, only when speech_text is Tamil"),
});
export interface WrittenReply { displayText: string; speechText: string; englishText: string | undefined }

/** Enough for six tool calls made one at a time, an answer and one correction. */
const MAX_ROUNDS = 9;
/** Longer than this feels broken in a conversation, so the scripted rules answer instead. */
const TURN_BUDGET_MS = 18_000;

/** The Zod schema that checks a tool's input also describes it to the model. */
function toGeminiTool(name: string, description: string, input: z.ZodObject): GeminiTool {
  const parameters = z.toJSONSchema(input, { io: "input" });
  delete parameters.$schema; // Gemini only needs the shape.
  return { type: "function", name, description, parameters };
}
const BOOKING_TOOLS = Object.entries(TOOLS).map(([name, tool]) => toGeminiTool(name, tool.description, tool.input));
const ALL_TOOLS = [...BOOKING_TOOLS, toGeminiTool(REPLY, "Answer the traveller. Always the last call of a turn.", replySchema)];
const ALL_NAMES = ALL_TOOLS.flatMap((tool) => (tool.name ? [tool.name] : []));

const userText = (text: string): Step => ({ type: "user_input", content: [{ type: "text", text }] });

/**
 * One turn with Gemini: the model calls tools until it is ready to answer.
 * Returns null when no usable answer came, or when the app speaks instead
 * (the read-back before booking, or the request to log in).
 */
export async function answerWithGemini(
  request: TurnRequest, turn: TurnContext, tools: ToolRunner,
  { style, isLoggedIn, settings }: { style: Style; isLoggedIn: boolean; settings: GeminiSettings },
): Promise<WrittenReply | null> {
  const ask = createGemini(settings);
  const context = buildContext(request, style, isLoggedIn, turn.now, turn.booking.whatsapp !== null);
  const transcript = request.history.map(({ role, text }) => `${role === "user" ? "Traveller" : "Voyra"}: ${text}`).join("\n");
  const steps: Step[] = [userText(`CONTEXT\n${context}\n\nCONVERSATION SO FAR\n${transcript || "(new)"}\n\nTRAVELLER SAYS\n${request.message}`)];
  const startedAt = Date.now();
  let corrections = 0;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    if (Date.now() - startedAt > TURN_BUDGET_MS) throw new GeminiUnavailable("offline");
    const answer = await ask(steps, SYSTEM_INSTRUCTION, ALL_TOOLS, tools.isLimitReached() ? [REPLY] : ALL_NAMES);
    // The model's own steps go back unchanged, as the API requires.
    steps.push(...answer);
    const calls = answer.filter((step) => step.type === "function_call");
    const bookingCalls = calls.filter((call) => call.name !== REPLY);

    for (const call of bookingCalls) {
      const result = await tools.callUnchecked(call.name, call.arguments);
      steps.push({
        type: "function_result", name: call.name, call_id: call.id, is_error: !result.ok,
        result: JSON.stringify(result.ok ? result.data : { error: result.error.message }),
      });
      if (turn.readBack || turn.needsLogin) return null;
    }

    const replyCall = calls.find((call) => call.name === REPLY);
    const written = replyCall ? replySchema.safeParse(replyCall.arguments) : fromPlainText(answer);
    const facts = `${context}\n${transcript}\n${request.message}\n${JSON.stringify(tools.results)}`;
    // An answer sent together with tool calls was written before their results were known.
    const problem = bookingCalls.length > 0 ? "Read the tool results first, then reply."
      : !written.success ? "Call reply with display_text and speech_text."
        : findProblem(Object.values(written.data).join(" "), facts);
    if (!problem && written.success) return { displayText: written.data.display_text, speechText: written.data.speech_text, englishText: written.data.english_text || undefined };

    if (bookingCalls.length === 0 && ++corrections > 1) return null;
    if (replyCall) steps.push({ type: "function_result", name: REPLY, call_id: replyCall.id, is_error: true, result: problem ?? "" });
    else if (bookingCalls.length === 0) steps.push(userText(problem ?? ""));
  }
  return null;
}

/** Some answers arrive as normal text instead of through the reply tool. */
function fromPlainText(answer: Step[]) {
  const text = answer.flatMap((step) => (step.type === "model_output" ? step.content ?? [] : []))
    .flatMap((part) => ("text" in part && typeof part.text === "string" ? [part.text] : [])).join(" ");
  return replySchema.safeParse({ display_text: text, speech_text: text });
}
