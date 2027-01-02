import { isTooFast } from "@/lib/agent/rate-limit";
import { runTurn } from "@/lib/agent/run-turn";
import { turnRequestSchema, type TurnResponse } from "@/lib/agent/types";
import { userDb } from "@/lib/db/clients";
import { geminiSettings } from "@/lib/env";
import { callerOf, readJson, refuseOutsiders } from "@/lib/http";
import { AppError, toResult, type Result } from "@/lib/services/errors";
import { ensureHolderId, getCurrentUser, requireCustomer } from "@/lib/services/session";

/** Gemini may need several calls in one turn. */
export const maxDuration = 60;
const MAX_BODY_LENGTH = 30_000;

/** One spoken or typed message for Voyra. */
export async function POST(request: Request): Promise<Response> {
  const refusal = refuseOutsiders(request);
  if (refusal) return refusal;
  const result: Result<TurnResponse> = await toResult(async () => {
    const parsed = turnRequestSchema.safeParse(await readJson(request, MAX_BODY_LENGTH));
    if (!parsed.success) throw new AppError("INVALID_INPUT", "I could not read that message. Try a shorter one.");

    const gemini = parsed.data.useDemo ? null : geminiSettings();
    if (gemini && isTooFast(callerOf(request))) throw new AppError("UNAVAILABLE", "That was a lot of messages. Wait a minute, then try again.");

    return runTurn(parsed.data, {
      gemini,
      isLoggedIn: (await getCurrentUser()) !== null,
      caller: { holderId: ensureHolderId, customer: requireCustomer, db: userDb },
    });
  });
  return Response.json(result);
}
