import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";

/**
 * The link in the WhatsApp message must open without logging in, so it carries
 * a signature that only the server can make. Guessing one is not practical,
 * and a signature for one ticket does not open another.
 */
function signatureOf(code: string): string {
  return createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY).update(`ticket-pdf:${code}`).digest("base64url");
}

export function ticketPdfUrl(code: string): string {
  return `${serverEnv().SITE_URL}/tickets/${code}?key=${signatureOf(code)}`;
}

export function isValidTicketKey(code: string, key: string): boolean {
  const [expected, given] = [Buffer.from(signatureOf(code)), Buffer.from(key)];
  // timingSafeEqual takes the same time for any wrong key, so a key cannot be found bit by bit.
  return expected.length === given.length && timingSafeEqual(expected, given);
}
