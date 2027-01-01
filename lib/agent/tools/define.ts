import "server-only";
import { z } from "zod";
import type { TurnContext } from "../context";

/** One thing Voyra can do. The description is written for the AI model. */
export interface Tool<I extends z.ZodObject, O> {
  /** "server" tools call a booking service; "screen" tools move the page. */
  place: "server" | "screen";
  description: string;
  input: I;
  run: (input: z.output<I>, turn: TurnContext) => Promise<O>;
}

export function defineTool<I extends z.ZodObject, O>(tool: Tool<I, O>): Tool<I, O> {
  return tool;
}

export const timeOfDay = z.enum(["morning", "afternoon", "evening", "night"]);
export const isoDate = z.string().describe("Date in India as YYYY-MM-DD");
export const ticketCount = z.number().int().min(1).max(6).describe("Number of tickets, 1 to 6");
