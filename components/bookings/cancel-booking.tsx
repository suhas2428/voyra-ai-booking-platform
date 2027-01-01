"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmCancellationAction, prepareCancellationAction } from "@/app/actions/booking";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/notice";
import { formatInr } from "@/lib/domain/money";
import type { PreparedCancellation } from "@/lib/domain/types";

/** Two steps: show the refund first, then cancel only after a clear yes. */
export function CancelBooking({ code }: { code: string }) {
  const router = useRouter();
  const [prepared, setPrepared] = useState<PreparedCancellation | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function ask() {
    setIsBusy(true);
    setMessage(null);
    const result = await prepareCancellationAction(code);
    setIsBusy(false);
    if (result.ok) setPrepared(result.data);
    else setMessage(result.error.message);
  }

  async function cancel() {
    if (!prepared) return;
    setIsBusy(true);
    const result = await confirmCancellationAction(prepared.token);
    setIsBusy(false);
    setPrepared(null);
    if (result.ok) router.refresh();
    else setMessage(result.error.message);
  }

  return (
    <section aria-label="Cancel this booking" className="mt-12 max-w-xl">
      {message && <div className="mb-3"><InlineError>{message}</InlineError></div>}
      {prepared ? (
        <div className="on-paper rounded-ticket border-l-8 border-vermilion px-5 py-5">
          <h2 className="board-sm text-[1.5rem]">Cancel booking {prepared.code}?</h2>
          <p className="mt-1">You get back {formatInr(prepared.refundInr)} in demo money. {prepared.refundReason}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="danger" onClick={cancel} busy={isBusy} busyLabel="Cancelling">Yes, cancel it</Button>
            <Button variant="outline" onClick={() => setPrepared(null)} disabled={isBusy}>Keep my booking</Button>
          </div>
        </div>
      ) : <Button variant="outline" onClick={ask} busy={isBusy} busyLabel="Checking the refund">Cancel booking</Button>}
    </section>
  );
}
