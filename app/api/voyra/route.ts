import { isTooFast } from "@/lib/agent/rate-limit";
import { runTurn } from "@/lib/agent/run-turn";
import { turnRequestSchema, type TurnResponse } from "@/lib/agent/types";
import { userDb } from "@/lib/db/clients";
import { geminiSettings } from "@/lib/env";
import { AppError, toResult, type Result } from "@/lib/services/errors";
import { ensureHolderId, getCurrentUser, requireCustomer } from "@/lib/services/session";

/** Gemini may need several calls in one turn. */
export const maxDuration = 60;
const MAX_BODY_LENGTH = 30_000;

/** Browsers send Origin with every POST, so a request from another website is refused. */
function isSameSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

/** One spoken or typed message for Voyra. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameSite(request) || !request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Not allowed" }, { status: 403 });
  }
  const result: Result<TurnResponse> = await toResult(async () => {
    const body = await request.text();
    const parsed = body.length <= MAX_BODY_LENGTH ? turnRequestSchema.safeParse(parseJson(body)) : null;
    if (!parsed?.success) throw new AppError("INVALID_INPUT", "I could not read that message. Try a shorter one.");

    const gemini = parsed.data.useDemo ? null : geminiSettings();
    const caller = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    if (gemini && isTooFast(caller)) throw new AppError("UNAVAILABLE", "That was a lot of messages. Wait a minute, then try again.");

    return runTurn(parsed.data, {
      gemini,
      isLoggedIn: (await getCurrentUser()) !== null,
      caller: { holderId: ensureHolderId, customer: requireCustomer, db: userDb },
    });
  });
  return Response.json(result);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
