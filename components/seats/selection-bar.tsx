"use client";

import { Button } from "@/components/ui/button";
import { CountingPrice } from "@/components/ui/counting-price";
import { InlineError } from "@/components/ui/notice";
import { seatsLabel } from "@/lib/domain/seats";

interface SelectionBarProps { seatNos: string[]; totalInr: number; message: string | null; busy: boolean; onContinue: () => void }

/** Stays at the bottom of the screen with the running total and the next step. */
export function SelectionBar({ seatNos, totalInr, message, busy, onContinue }: SelectionBarProps) {
  const count = seatNos.length;
  return (
    <div data-selection-bar className="sticky bottom-[var(--voyra-panel,0px)] z-10 -mx-4 mt-6 border-t-2 border-amber bg-ink px-4 pb-4 pt-3 sm:mx-0 sm:px-0">
      {message && <div className="mb-3"><InlineError>{message}</InlineError></div>}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <CountingPrice amount={totalInr} className="board block text-[2rem]" />
          <p className="truncate text-[0.95rem] text-mist">{count === 0 ? "No seats picked yet" : seatsLabel(seatNos)}</p>
        </div>
        <Button onClick={onContinue} disabled={count === 0} busy={busy} busyLabel="Holding seats" className="shrink-0">
          {count === 0 ? "Pick a seat" : `Hold ${count} seat${count > 1 ? "s" : ""}`}
        </Button>
      </div>
    </div>
  );
}
