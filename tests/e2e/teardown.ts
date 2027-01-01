import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

/** Deletes the accounts the tests made. Their bookings and seats go with them. */
export default async function teardown(): Promise<void> {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) return;
  const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  const testUsers = data.users.filter((user) => /^e2e-.*@example\.com$/.test(user.email ?? ""));
  await Promise.all(testUsers.map((user) => db.auth.admin.deleteUser(user.id)));
}
