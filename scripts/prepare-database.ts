/**
 * Runs before the production build on Vercel (see vercel.json):
 * creates any missing tables, then adds missing days of demo data.
 * It stops the build if the database is not ready, so a broken site is never published.
 * Safe to repeat: applied migrations are skipped and bookings are kept.
 */
import { spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "../lib/supabase-env";

const API_WAIT_TRIES = 15;

function stop(message: string): never {
  console.error(`Database setup stopped. ${message}`);
  process.exit(1);
}

/** Runs a command without showing the database password in the build log. */
function run(command: string, args: string[], secret = ""): void {
  const result = spawnSync("npx", [command, ...args], { encoding: "utf8" });
  const output = `${result.stdout}${result.stderr}`;
  console.log((secret ? output.replaceAll(secret, "[hidden]") : output).trim());
  if (result.status !== 0) stop(`"${command} ${args[0] ?? ""}" failed. See the lines above.`);
}

function createTables(databaseUrl: string): void {
  const url = new URL(databaseUrl);
  url.search = url.searchParams.get("sslmode") ? `?sslmode=${url.searchParams.get("sslmode")}` : "";
  process.env.SUPABASE_TELEMETRY_DISABLED = "1";
  run("supabase", ["db", "push", "--yes", "--db-url", url.href], url.password);
}

/** The data API needs a moment to notice new tables. */
async function waitForApi(url: string, secretKey: string): Promise<void> {
  const db = createClient(url, secretKey, { auth: { persistSession: false } });
  for (let i = 0; i < API_WAIT_TRIES; i++) {
    const { error } = await db.from("cities").select("id").limit(1);
    if (!error) return;
    await wait(2_000);
  }
  stop("The tables exist, but the Supabase API cannot see them yet. Deploy again in a minute.");
}

/** Sign-up works at once only when Supabase does not ask for an email confirmation. */
async function reportEmailSetting(url: string, publishableKey: string): Promise<void> {
  const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: publishableKey } }).catch(() => null);
  const settings: unknown = response?.ok ? await response.json() : null;
  if (typeof settings !== "object" || settings === null || !("mailer_autoconfirm" in settings)) {
    console.log("Could not read the Supabase sign-up settings.");
  } else if (settings.mailer_autoconfirm === true) {
    console.log("Confirm email is off, so new visitors can sign up at once.");
  } else {
    console.warn("WARNING: Confirm email is ON in Supabase. New visitors may never get the email, so they cannot sign up. Turn it off under Authentication > Email.");
  }
}

async function main(): Promise<void> {
  if (process.env.VERCEL_ENV !== "production") {
    console.log("Not a production deployment, so the database is left alone.");
    return;
  }
  const settings = supabaseEnv(process.env);
  const missing = Object.entries(settings).filter(([, value]) => !value).map(([name]) => name);
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY } = settings;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SECRET_KEY) {
    stop(`Missing ${missing.join(", ")}. Connect a Supabase database on the project's Storage page, then deploy again.`);
  }
  const databaseUrl = process.env.POSTGRES_URL_NON_POOLING;
  if (databaseUrl) createTables(databaseUrl);
  else console.log("No POSTGRES_URL_NON_POOLING, so the three SQL files must already have been run by hand.");
  await waitForApi(SUPABASE_URL, SUPABASE_SECRET_KEY);
  run("tsx", ["scripts/seed.ts"]);
  await reportEmailSetting(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}

await main();
