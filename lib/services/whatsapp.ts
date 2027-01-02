import "server-only";
import { z } from "zod";
import type { WhatsAppSettings } from "@/lib/env";

/** Sends one PDF with Meta's WhatsApp Cloud API: upload the file, then send a message that points to it. */
const TIMEOUT_MS = 15_000;

/** Why a message was refused. The text for travellers is in ticket-delivery.ts. */
export type WhatsAppFailure = "not_on_test_list" | "busy" | "unavailable";

export class WhatsAppError extends Error {
  constructor(readonly reason: WhatsAppFailure, message: string) {
    super(message);
    this.name = "WhatsAppError";
  }
}

// https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes/
const REASONS: Record<number, WhatsAppFailure> = { 131030: "not_on_test_list", 4: "busy", 80007: "busy", 130429: "busy", 131056: "busy" };

const errorSchema = z.object({ error: z.object({ code: z.number(), message: z.string() }) });
const mediaSchema = z.object({ id: z.string() });
const sentSchema = z.object({ messages: z.array(z.object({ id: z.string() })).min(1) });

async function post<S extends z.ZodType>(settings: WhatsAppSettings, path: "media" | "messages", body: FormData | string, answer: S): Promise<z.output<S>> {
  const { baseUrl, version, phoneNumberId, token } = settings;
  let data: unknown;
  let status: number;
  try {
    const response = await fetch(`${baseUrl}/${version}/${phoneNumberId}/${path}`, {
      method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS),
      // For a form, fetch writes the content type itself, with the boundary.
      headers: { authorization: `Bearer ${token}`, ...(typeof body === "string" ? { "content-type": "application/json" } : {}) },
    });
    status = response.status;
    data = await response.json();
  } catch (error) {
    throw new WhatsAppError("unavailable", error instanceof Error ? error.message : "No answer");
  }
  const parsed = answer.safeParse(data);
  if (parsed.success) return parsed.data;
  const problem = errorSchema.safeParse(data);
  if (!problem.success) throw new WhatsAppError("unavailable", `Unexpected answer with status ${status}`);
  const { code, message } = problem.data.error;
  throw new WhatsAppError(REASONS[code] ?? "unavailable", `${code} ${message}`);
}

export interface TicketMessage {
  to: string;
  pdf: Buffer;
  fileName: string;
  /** Fills {{1}}, {{2}}, ... in the approved message template, in order. */
  values: string[];
}

/** Returns the message ID. "Accepted by WhatsApp" is all it proves: the phone may still be switched off. */
export async function sendTicketMessage(settings: WhatsAppSettings, { to, pdf, fileName, values }: TicketMessage): Promise<string> {
  const form = new FormData();
  form.set("messaging_product", "whatsapp");
  form.set("type", "application/pdf");
  form.set("file", new Blob([new Uint8Array(pdf)], { type: "application/pdf" }), fileName);
  const media = await post(settings, "media", form, mediaSchema);

  const sent = await post(settings, "messages", JSON.stringify({
    messaging_product: "whatsapp", recipient_type: "individual", to: to.replace("+", ""), type: "template",
    template: {
      name: settings.template, language: { code: settings.templateLanguage },
      components: [
        { type: "header", parameters: [{ type: "document", document: { id: media.id, filename: fileName } }] },
        { type: "body", parameters: values.map((text) => ({ type: "text", text })) },
      ],
    },
  }), sentSchema);
  return sent.messages[0]!.id;
}
