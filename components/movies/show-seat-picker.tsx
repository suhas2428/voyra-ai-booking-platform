"use client";

import { HallSeatMap } from "@/components/seats/hall-seat-map";
import { SelectionBar } from "@/components/seats/selection-bar";
import { useSeatSelection } from "@/components/seats/use-seat-selection";
import type { ShowDetail } from "@/lib/domain/types";

export function ShowSeatPicker({ show }: { show: ShowDetail }) {
  const { selected, totalInr, message, isHolding, pick, holdAndContinue } = useSeatSelection({
    kind: "movie", eventId: show.id, title: show.movie.title, seats: show.seats, nextPath: "/checkout",
  });
  return (
    <>
      <section aria-labelledby="seats-title" className="on-paper perf-bottom -mx-4 px-2 pb-8 pt-6 sm:mx-0 sm:rounded-ticket sm:px-8">
        <h2 id="seats-title" className="sr-only">Choose your seats</h2>
        <HallSeatMap seats={show.seats} selected={selected} onPick={pick} />
      </section>
      <SelectionBar seatNos={selected} totalInr={totalInr} message={message} busy={isHolding} onContinue={() => void holdAndContinue()} />
    </>
  );
}
