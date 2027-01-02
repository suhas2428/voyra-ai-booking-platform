import "server-only";
import { z } from "zod";
import { siteUrl, supabaseEnv } from "./supabase-env";

/**
 * In January 2027 the free plan allowed 15 requests a minute for Flash-Lite, but
 * only 20 a day for Flash, which is about one booking. So the lighter one goes first.
 */
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_BACKUP_MODEL = "gemini-3.8-flash";
/** Google suggests the Lite voice for conversations, because it starts sooner. */
const DEFAULT_GEMINI_VOICE_MODEL = "gemini-3.8-flash-lite-tts";
const DEFAULT_GEMINI_BACKUP_VOICE_MODEL = "gemini-3.8-flash-tts";

const DEFAULT_WHATSAPP_VERSION = "v26.0";

const envSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  SUPABASE_SECRET_KEY: z.string().min(20),
  SITE_URL: z.url().default("http://localhost:3000"),
  // Without a key, Voyra runs in Demo Mode.
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().optional().transform((model) => model || DEFAULT_GEMINI_MODEL),
  GEMINI_BACKUP_MODEL: z.string().trim().optional().transform((model) => model || DEFAULT_GEMINI_BACKUP_MODEL),
  GEMINI_VOICE_MODEL: z.string().trim().optional().transform((model) => model || DEFAULT_GEMINI_VOICE_MODEL),
  GEMINI_BACKUP_VOICE_MODEL: z.string().trim().optional().transform((model) => model || DEFAULT_GEMINI_BACKUP_VOICE_MODEL),
  // Only the automated tests set this, to talk to a pretend Gemini.
  GEMINI_BASE_URL: z.url().optional(),
  // All three are needed for automatic sending. Without them, travellers send the ticket with one tap.
  WHATSAPP_ACCESS_TOKEN: z.string().trim().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().trim().optional(),
  WHATSAPP_TEMPLATE: z.string().trim().optional(),
  WHATSAPP_TEMPLATE_LANGUAGE: z.string().trim().optional().transform((code) => code || "en"),
  WHATSAPP_API_VERSION: z.string().trim().optional().transform((version) => version || DEFAULT_WHATSAPP_VERSION),
  // Only the automated tests set this, to talk to a pretend WhatsApp.
  WHATSAPP_BASE_URL: z.url().default("https://graph.facebook.com"),
});

type Env = z.infer<typeof envSchema>;
let cached: Env | null = null;

/** Checked on first use, so a missing key gives one clear message in the server log. */
export function serverEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse({ ...process.env, ...supabaseEnv(process.env), SITE_URL: siteUrl(process.env) });
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Missing or invalid environment variables: ${names}. See .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

/** Null means Demo Mode. */
export function geminiSettings(): { apiKey: string; model: string; backupModel?: string | undefined; baseUrl?: string | undefined } | null {
  const { GEMINI_API_KEY, GEMINI_MODEL, GEMINI_BACKUP_MODEL, GEMINI_BASE_URL } = serverEnv();
  return GEMINI_API_KEY ? { apiKey: GEMINI_API_KEY, model: GEMINI_MODEL, backupModel: GEMINI_BACKUP_MODEL, baseUrl: GEMINI_BASE_URL } : null;
}

/** The natural voice uses the same free key. Null means that the device's own voice speaks. */
export function voiceSettings(): ReturnType<typeof geminiSettings> {
  const gemini = geminiSettings();
  return gemini && { ...gemini, model: serverEnv().GEMINI_VOICE_MODEL, backupModel: serverEnv().GEMINI_BACKUP_VOICE_MODEL };
}

export interface WhatsAppSettings {
  baseUrl: string; version: string; token: string; phoneNumberId: string; template: string; templateLanguage: string;
}

/** Null means that VOYRA cannot send WhatsApp messages by itself. */
export function whatsAppSettings(): WhatsAppSettings | null {
  const env = serverEnv();
  const { WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_PHONE_NUMBER_ID: phoneNumberId, WHATSAPP_TEMPLATE: template } = env;
  if (!token || !phoneNumberId || !template) return null;
  return { token, phoneNumberId, template, templateLanguage: env.WHATSAPP_TEMPLATE_LANGUAGE, version: env.WHATSAPP_API_VERSION, baseUrl: env.WHATSAPP_BASE_URL };
}
