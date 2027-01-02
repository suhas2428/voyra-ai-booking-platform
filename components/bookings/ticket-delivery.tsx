"use client";

import { useEffect, useState } from "react";
import { resendTicketAction, ticketDeliveryAction } from "@/app/actions/booking";
import { Button, buttonClass } from "@/components/ui/button";
import { InlineError } from "@/components/ui/notice";
import { formatPhone } from "@/lib/domain/phone";
import type { TicketDelivery as Delivery } from "@/lib/domain/types";

const CHECK_EVERY_MS = 2_000;

/** What happened to the PDF ticket, and every way to get it by hand. */
export function TicketDelivery({ code, initial, isCancelled }: { code: string; initial: Delivery; isCancelled: boolean }) {
  const [delivery, setDelivery] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const shareFile = useShareableFile(code);
  const isSending = delivery.status === "sending";

  useEffect(() => {
    if (!isSending) return;
    // The server stops saying "sending" after a minute, so this always ends.
    const timer = setInterval(() => void ticketDeliveryAction(code).then((result) => { if (result.ok) setDelivery(result.data); }), CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [isSending, code]);

  async function sendAgain() {
    setIsBusy(true);
    const result = await resendTicketAction(code);
    setIsBusy(false);
    setError(result.ok ? null : result.error.message);
    if (result.ok) setDelivery(result.data);
  }

  return (
    <section aria-labelledby="pdf-title" className="mt-10 max-w-xl">
      <h2 id="pdf-title" className="board-sm text-[1.7rem]">PDF ticket</h2>
      {!isCancelled && <p role="status" className="mt-1 text-mist">{describe(delivery)}</p>}
      {error && <div className="mt-3"><InlineError>{error}</InlineError></div>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {delivery.canRetry && <Button onClick={sendAgain} busy={isBusy} busyLabel="Sending">Try again</Button>}
        {!isCancelled && !isSending && (
          <a href={delivery.chatUrl} target="_blank" rel="noopener noreferrer" className={buttonClass(delivery.status === "manual" ? "primary" : "outline")}>Send on WhatsApp</a>
        )}
        <a href={`/tickets/${code}?download`} className={buttonClass("outline")}>Download PDF</a>
        {shareFile && <Button variant="outline" onClick={shareFile}>Share PDF file</Button>}
      </div>
    </section>
  );
}

function describe({ status, phone, message }: Delivery): string {
  const number = phone ? formatPhone(phone) : null;
  switch (status) {
    case "sending": return `Sending to ${number} on WhatsApp.`;
    case "sent": return `Sent to ${number} on WhatsApp. If it does not arrive in a minute, send it with the button.`;
    case "failed": return `Not sent to ${number}. ${message} Your booking is safe.`;
    case "manual": return number
      ? `Send it to ${number}. WhatsApp opens with your ticket link already typed, so you only tap send.`
      : "Send it on WhatsApp. Choose a chat, then tap send.";
  }
}

/** Phones can hand the real PDF file to WhatsApp. The file is loaded first, because sharing must start right after the tap. */
function useShareableFile(code: string): (() => void) | null {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    const sample = new File([], "ticket.pdf", { type: "application/pdf" });
    if (!matchMedia("(pointer: coarse)").matches || !navigator.canShare?.({ files: [sample] })) return;
    let isCurrent = true;
    fetch(`/tickets/${code}`).then(async (response) => {
      if (response.ok && isCurrent) setFile(new File([await response.blob()], `VOYRA-ticket-${code}.pdf`, { type: "application/pdf" }));
    }).catch(() => undefined); // The download button still works.
    return () => { isCurrent = false; };
  }, [code]);
  // Closing the share sheet rejects the promise, which is not an error.
  return file && (() => void navigator.share({ files: [file] }).catch(() => undefined));
}
