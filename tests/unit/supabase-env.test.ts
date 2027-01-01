import { describe, expect, it } from "vitest";
import { siteUrl, supabaseEnv } from "@/lib/supabase-env";

describe("supabaseEnv", () => {
  it("prefers this project's names, and skips blank values", () => {
    expect(supabaseEnv({
      SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_URL: "https://a.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "new", SUPABASE_ANON_KEY: "old",
      SUPABASE_SERVICE_ROLE_KEY: "service",
    })).toEqual({ SUPABASE_URL: "https://a.supabase.co", SUPABASE_PUBLISHABLE_KEY: "new", SUPABASE_SECRET_KEY: "service" });
  });
});

describe("siteUrl", () => {
  it("uses SITE_URL first, then the Vercel address", () => {
    expect(siteUrl({ SITE_URL: "https://my.site", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://my.site");
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
    expect(siteUrl({})).toBeUndefined();
  });
});
