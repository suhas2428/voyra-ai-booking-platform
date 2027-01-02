import "server-only";
import { z } from "zod";
import type { TurnContext } from "../context";
import { saysDay } from "../demo/hear";
import { isSameText, STANDARD_QUESTIONS } from "../fixed-phrases";
import type { Phrase, Style } from "../language";
import { createSuggester, missingQuestion } from "../next-line";
import { TOOLS, type ToolOutcome, type ToolRunner } from "../tools";
import type { TurnRequest } from "../types";
import { createGemini, GeminiUnavailable, type GeminiSettings, type GeminiTool, type Step } from "./client";
import { findProblem } from "./guard";
import { buildContext, SYSTEM_INSTRUCTION } from "./prompt";

const REPLY = "reply";
const SUGGESTED = "suggested_answer";
const replySchema = z.object({
  ready_line: z.enum([SUGGESTED, ...Object.keys(STANDARD_QUESTIONS)]).optional()
    .describe("Preferred. Says the suggested_answer of the latest tool result, or one of the standard_questions. Leave the other fields out"),
  display_text: z.string().trim().max(600).optional().describe("Shown on screen"),
  speech_text: z.string().trim().max(600).optional().describe("Read aloud"),
  english_text: z.string().trim().max(600).optional().describe("The same message in simple English, only when speech_text is Tamil"),
});
/** The AI chose a line of the app, or wrote its own. */
export type GeminiReply = { phrase: Phrase } | WrittenReply;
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

/** The AI likes to assume "today". A wrong day is a wrong ticket, so the app checks that someone named a day. */
const NEEDS_DAY: ReadonlySet<string> = new Set(["searchBuses", "searchMovies", "getShowtimes"]);
const NO_DAY = JSON.stringify({ error: "The traveller has not said which day. Ask with ready_line date, unless from, to or city is also missing." });

const userText = (text: string): Step => ({ type: "user_input", content: [{ type: "text", text }] });

/**
 * One turn with Gemini: the model calls tools until it is ready to answer.
 * Returns null when no usable answer came, or when the app speaks instead
 * (the read-back before booking, or the request to log in).
 */
export async function answerWithGemini(
  request: TurnRequest, turn: TurnContext, tools: ToolRunner,
  { style, isLoggedIn, settings }: { style: Style; isLoggedIn: boolean; settings: GeminiSettings },
): Promise<GeminiReply | null> {
  const ask = createGemini(settings);
  const context = buildContext(request, style, isLoggedIn, turn.now, turn.booking.whatsapp !== null);
  const transcript = request.history.map(({ role, text }) => `${role === "user" ? "Traveller" : "Voyra"}: ${text}`).join("\n");
  const steps: Step[] = [userText(`CONTEXT\n${context}\n\nCONVERSATION SO FAR\n${transcript || "(new)"}\n\nTRAVELLER SAYS\n${request.message}`)];
  const suggest = createSuggester(() => turn.booking);
  const isDayKnown = turn.booking.busSearch !== null || turn.booking.movieSearch !== null
    || [request.message, ...request.history.map((line) => line.text)].some((text) => saysDay(text, turn.now));
  let suggested: Phrase | null = null;
  const startedAt = Date.now();
  let corrections = 0;

  /** One line in the server log for each answer: what was called and how long it took. No words of the traveller. */
  const log = (round: number) => console.info(`[gemini turn] ${round + 1} requests, ${Date.now() - startedAt} ms, ${tools.results.length} tools`);

  for (let round = 0; round < MAX_ROUNDS; round++) {
    if (Date.now() - startedAt > TURN_BUDGET_MS) throw new GeminiUnavailable("offline");
    const answer = await ask(steps, SYSTEM_INSTRUCTION, ALL_TOOLS, tools.isLimitReached() ? [REPLY] : ALL_NAMES);
    // The model's own steps go back unchanged, as the API requires.
    steps.push(...answer);
    const calls = answer.filter((step) => step.type === "function_call");
    const bookingCalls = calls.filter((call) => call.name !== REPLY);

    for (const call of bookingCalls) {
      if (!isDayKnown && NEEDS_DAY.has(call.name)) {
        steps.push({ type: "function_result", name: call.name, call_id: call.id, is_error: true, result: NO_DAY });
        continue;
      }
      const result = await tools.callUnchecked(call.name, call.arguments);
      // The runner knows the tool by name, so its data has the type of that tool.
      if (result.ok) suggested = suggest({ name: call.name, data: result.data } as ToolOutcome);
      else if (call.name === "prepareBooking") suggested = suggest("failed");
      steps.push({
        type: "function_result", name: call.name, call_id: call.id, is_error: !result.ok,
        result: JSON.stringify({ ...(result.ok ? result.data as object : { error: result.error.message }), ...(suggested ? { [SUGGESTED]: suggested[style], how_to_say_it: `Call reply with only ready_line: ${SUGGESTED}` } : {}) }),
      });
      if (turn.readBack || turn.needsLogin) {
        log(round);
        return null;
      }
    }

    const replyCall = calls.find((call) => call.name === REPLY);
    const chosen = replyCall && bookingCalls.length === 0 ? readyLine(replyCall.arguments, suggested) : null;
    if (bookingCalls.length === 0) log(round);
    if (chosen) return { phrase: chosen };
    const written = replyCall ? replySchema.safeParse(replyCall.arguments) : fromPlainText(answer);
    const facts = `${context}\n${transcript}\n${request.message}\n${JSON.stringify(tools.results)}`;
    // An answer sent together with tool calls was written before their results were known.
    const problem = bookingCalls.length > 0 ? "Read the tool results first, then reply."
      : !written.success || !written.data.display_text || !written.data.speech_text ? "Call reply with a ready_line that exists, or with display_text and speech_text."
        : isSameText(written.data.display_text, request.message) ? "Do not repeat the traveller. Answer, or ask what they would like to do."
          : findProblem(`${written.data.display_text} ${written.data.speech_text} ${written.data.english_text ?? ""}`, facts);
    if (!problem && written.data?.display_text && written.data.speech_text) {
      const { display_text, speech_text, english_text } = written.data;
      // The AI copied the suggestion, so the app's own line is used, with its own spoken Tamil.
      if (suggested && isSameText(display_text, suggested[style])) return { phrase: suggested };
      const question = missingQuestion(display_text, suggested);
      const add = (text: string, key: Style) => (question ? `${text} ${question[key]}` : text);
      return {
        displayText: add(display_text, style), speechText: add(speech_text, style === "en" ? "en" : "ta"),
        englishText: english_text ? add(english_text, "en") : suggested?.en,
      };
    }

    if (bookingCalls.length === 0 && ++corrections > 1) return null;
    if (replyCall) steps.push({ type: "function_result", name: REPLY, call_id: replyCall.id, is_error: true, result: problem ?? "" });
    else if (bookingCalls.length === 0) steps.push(userText(problem ?? ""));
  }
  return null;
}

function readyLine(input: unknown, suggested: Phrase | null): Phrase | null {
  const name = replySchema.safeParse(input).data?.ready_line;
  return name === SUGGESTED ? suggested : (name && STANDARD_QUESTIONS[name]) || null;
}

/** Some answers arrive as normal text instead of through the reply tool. */
function fromPlainText(answer: Step[]) {
  const text = answer.flatMap((step) => (step.type === "model_output" ? step.content ?? [] : []))
    .flatMap((part) => ("text" in part && typeof part.text === "string" ? [part.text] : [])).join(" ");
  return replySchema.safeParse({ display_text: text, speech_text: text });
}
