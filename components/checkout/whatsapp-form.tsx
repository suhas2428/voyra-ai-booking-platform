"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { formatPhone } from "@/lib/domain/phone";
import { whatsappSchema } from "@/lib/validation/schemas";

interface WhatsappFormProps { saved: string | null; onSave: (phone: string) => void; onCancel?: (() => void) | undefined }

/** Asked once for every booking, just before the review. */
export function WhatsappForm({ saved, onSave, onCancel }: WhatsappFormProps) {
  const [typed, setTyped] = useState(saved ? formatPhone(saved) : "");
  const [error, setError] = useState<string>();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = whatsappSchema.safeParse(typed);
    if (parsed.success) return onSave(parsed.data);
    setError(parsed.error.issues[0]?.message);
    document.getElementById("whatsapp")?.focus();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="on-paper perf-bottom max-w-xl rounded-ticket px-5 pb-9 pt-6 sm:px-8">
      <h2 className="board-sm text-[1.7rem]">Where should your ticket go?</h2>
      <p className="mb-4 mt-1.5 text-faded">Give the WhatsApp number for your PDF ticket. VOYRA uses it for nothing else.</p>
      <TextField id="whatsapp" label="WhatsApp number" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} value={typed} error={error}
        hint="10 digits for India. For other countries, start with + and the country code." onChange={(e) => { setTyped(e.target.value); setError(undefined); }} />
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <Button type="submit">Continue to review</Button>
        {onCancel && <Button variant="quiet" onClick={onCancel}>Keep the old number</Button>}
      </div>
    </form>
  );
}
