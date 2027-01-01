import "server-only";

const WINDOW_MS = 60_000;
const MAX_TURNS = 30;
const MAX_CALLERS = 5_000;
const recent = new Map<string, number[]>();

/**
 * Stops one visitor from using up the free Gemini quota. The count lives in
 * this server's memory, so it is a speed bump and not a hard limit: each
 * serverless instance keeps its own count.
 */
export function isTooFast(caller: string, now = Date.now()): boolean {
  const turns = (recent.get(caller) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.size > MAX_CALLERS) recent.clear();
  recent.set(caller, [...turns, now]);
  return turns.length >= MAX_TURNS;
}
