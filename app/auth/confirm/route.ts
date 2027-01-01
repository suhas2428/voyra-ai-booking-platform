import { NextResponse, type NextRequest } from "next/server";
import { userDb } from "@/lib/db/clients";
import { safeNextPath } from "@/lib/domain/redirects";
import { serverEnv } from "@/lib/env";

/** Opened from the confirmation email. Swaps the one-time code for a session. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const site = serverEnv().SITE_URL;
  const code = searchParams.get("code");
  if (code) {
    const { error } = await (await userDb()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, site));
  }
  // The address is confirmed even if the link opened in a different browser, so logging in works.
  return NextResponse.redirect(new URL(`/login?notice=confirmed&next=${encodeURIComponent(next)}`, site));
}
