/** Browsers send Origin with every POST, so a request from another website is refused. */
function isSameSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

/** Null when a JSON request from VOYRA's own pages may go on. */
export function refuseOutsiders(request: Request): Response | null {
  const isAllowed = isSameSite(request) && request.headers.get("content-type")?.startsWith("application/json");
  return isAllowed ? null : Response.json({ error: "Not allowed" }, { status: 403 });
}

/** The body as unchecked data, or null when it is too long or not JSON. */
export async function readJson(request: Request, maxLength: number): Promise<unknown> {
  const body = await request.text();
  if (body.length > maxLength) return null;
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/** The visitor's address, used only to count requests. */
export const callerOf = (request: Request): string => request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
