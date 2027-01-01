import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { z } from "zod";
import { userDb } from "@/lib/db/clients";
import type { Customer } from "./bookings";
import { AppError } from "./errors";

const HOLDER_COOKIE = "voyra_holder";
const HOLDER_MAX_AGE_SECONDS = 60 * 60 * 24;

export interface CurrentUser { id: string; email: string; name: string }

const claimsSchema = z.object({
  sub: z.uuid(),
  email: z.string().default(""),
  user_metadata: z.object({ full_name: z.string().optional() }).default({}),
});

/** The signed-in user. getClaims() verifies the token's signature, unlike getSession(). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const db = await userDb();
  const { data } = await db.auth.getClaims();
  const parsed = claimsSchema.safeParse(data?.claims);
  if (!parsed.success) return null;
  const { sub, email, user_metadata } = parsed.data;
  return { id: sub, email, name: user_metadata.full_name || email.split("@")[0] || "Traveller" };
});

export async function readHolderId(): Promise<string | null> {
  const value = (await cookies()).get(HOLDER_COOKIE)?.value;
  return z.uuid().safeParse(value).success ? (value ?? null) : null;
}

/** Only works inside a server action or route handler, where cookies can be set. */
export async function ensureHolderId(): Promise<string> {
  const existing = await readHolderId();
  if (existing) return existing;
  const holderId = crypto.randomUUID();
  (await cookies()).set(HOLDER_COOKIE, holderId, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: HOLDER_MAX_AGE_SECONDS,
  });
  return holderId;
}

export async function requireCustomer(): Promise<Customer> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("LOGIN_REQUIRED");
  return { userId: user.id, name: user.name, holderId: await ensureHolderId() };
}
