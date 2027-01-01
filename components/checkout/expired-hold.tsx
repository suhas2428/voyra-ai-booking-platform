"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { holdSeatsAction } from "@/app/actions/booking";
import { Button } from "@/components/ui/button";
import { InlineError, Notice } from "@/components/ui/notice";
import { useBookingStore } from "@/lib/store/booking-store";

/** Shown when the 5 minutes run out. Passenger details are kept. */
export function ExpiredHold({ onHeldAgain }: { onHeldAgain?: () => void }) {
  const router = useRouter();
  const { selection, seatNos, setHold } = useBookingStore();
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  if (!selection || selection.kind === "ride") return null;
  const { kind, eventId } = selection;
  const seatPage = kind === "bus" ? `/bus/${eventId}` : `/shows/${eventId}`;

  async function holdAgain() {
    setIsBusy(true);
    const result = await holdSeatsAction({ kind, eventId, seatNos });
    setIsBusy(false);
    if (!result.ok) {
      setMessage(result.error.message);
      return;
    }
    setHold(result.data);
    onHeldAgain?.();
  }

  return (
    <Notice tone="error" title="Your 5-minute hold has ended"
      actions={<>
        <Button onClick={holdAgain} busy={isBusy} busyLabel="Holding seats">Hold {seatNos.join(", ")} again</Button>
        <Button variant="outline" onClick={() => router.push(seatPage)}>Choose other seats</Button>
      </>}>
      <p>The seats went back on sale, and nothing was booked. The details you typed are still here.</p>
      {message && <div className="mt-4"><InlineError>{message}</InlineError></div>}
    </Notice>
  );
}
