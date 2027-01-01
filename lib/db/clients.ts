import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/env";
import type { Database } from "./database.types";

export type Db = SupabaseClient<Database>;

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
let publicClient: Db | null = null;
let adminClient: Db | null = null;

/** Reads the public catalogue with the least powerful key. */
export function publicDb(): Db {
  const env = serverEnv();
  publicClient ??= createClient<Database>(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, noSession);
  return publicClient;
}

/**
 * Uses the secret key and skips row level security. Only services that hold,
 * book or cancel seats may use it, always with a user ID taken from the
 * verified session and never from the browser.
 */
export function adminDb(): Db {
  const env = serverEnv();
  adminClient ??= createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, noSession);
  return adminClient;
}

/** Acts as the signed-in user, so row level security applies. New for every request. */
export async function userDb(): Promise<Db> {
  const env = serverEnv();
  const cookieStore = await cookies();
  return createServerClient<Database>(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server components cannot set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
