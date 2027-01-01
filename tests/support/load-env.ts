import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.SUPABASE_URL) {
  throw new Error("Database tests need Supabase. Run npm run db:start and fill in .env.local.");
}
