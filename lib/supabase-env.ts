type Env = Record<string, string | undefined>;

/**
 * The Supabase settings under this project's names. A database added from
 * Vercel's Storage page may use Supabase's older names, so those work too.
 */
export function supabaseEnv(env: Env) {
  return {
    SUPABASE_URL: env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      || env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SECRET_KEY: env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

/** The public address: SITE_URL if set, otherwise the one Vercel gives the project. */
export function siteUrl(env: Env): string | undefined {
  return env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);
}
