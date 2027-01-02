import "server-only";
import { z } from "zod";
import { AppError, toResult, type Result } from "@/lib/services/errors";
import type { TurnContext } from "../context";
import type { Tool } from "./define";
import { prepareBooking, prepareCancellation, showReview } from "./review";
import { applyFilters, highlightOption, navigateTo } from "./screen";
import { compareRides, getMyBookings, getShowtimes, searchBuses, searchMovies } from "./search";
import { chooseStops, fillPassengerDetails, getBusSeats, getShowSeats, holdSeats, selectSeats } from "./seats";

/** confirmBooking and confirmCancellation are missing on purpose: only the app calls them. */
export const TOOLS = {
  searchBuses, getBusSeats, searchMovies, getShowtimes, getShowSeats, compareRides,
  holdSeats, prepareBooking, prepareCancellation, getMyBookings,
  navigateTo, applyFilters, highlightOption, selectSeats, chooseStops, fillPassengerDetails, showReview,
};

type Tools = typeof TOOLS;
export type ToolName = keyof Tools;
type InputOf<K extends ToolName> = z.input<Tools[K]["input"]>;
export type ToolOutput<K extends ToolName> = Awaited<ReturnType<Tools[K]["run"]>>;
/** A tool that succeeded, with its name, so the type of its data is known. */
export type ToolOutcome = { [K in ToolName]: { name: K; data: ToolOutput<K> } }[ToolName];

export const MAX_TOOL_CALLS = 6;

export interface ToolRunner {
  call: <K extends ToolName>(name: K, input: InputOf<K>) => Promise<Result<ToolOutput<K>>>;
  /** For names and arguments written by the AI model, which may be wrong. */
  callUnchecked: (name: string, input: unknown) => Promise<Result<unknown>>;
  isLimitReached: () => boolean;
  /** Every result so far, used to check that an answer only contains real facts. */
  results: unknown[];
}

export function isToolName(name: string): name is ToolName {
  return Object.hasOwn(TOOLS, name);
}

export function createToolRunner(turn: TurnContext): ToolRunner {
  let calls = 0;
  const results: unknown[] = [];

  async function callUnchecked(name: string, input: unknown): Promise<Result<unknown>> {
    const result = await toResult(async () => {
      if (!isToolName(name)) throw new AppError("INVALID_INPUT", `There is no tool called ${name}.`);
      if (calls >= MAX_TOOL_CALLS) throw new AppError("INVALID_INPUT", "No more tool calls in this turn. Answer with what you know.");
      calls += 1;
      const tool = TOOLS[name] as unknown as Tool<z.ZodObject, unknown>;
      const parsed = tool.input.safeParse(input);
      if (!parsed.success) {
        throw new AppError("INVALID_INPUT", parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "));
      }
      return tool.run(parsed.data, turn);
    });
    results.push(result.ok ? result.data : result.error.message);
    return result;
  }
  return {
    callUnchecked,
    call: (name, input) => callUnchecked(name, input) as ReturnType<ToolRunner["call"]> as never,
    isLimitReached: () => calls >= MAX_TOOL_CALLS,
    results,
  };
}
