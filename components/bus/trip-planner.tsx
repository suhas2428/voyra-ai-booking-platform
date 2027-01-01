"use client";

import { BusSeatMap } from "@/components/seats/bus-seat-map";
import { SelectionBar } from "@/components/seats/selection-bar";
import { useSeatSelection } from "@/components/seats/use-seat-selection";
import type { BusTripDetail } from "@/lib/domain/types";
import { useBookingStore } from "@/lib/store/booking-store";
import { StopPicker } from "./stop-picker";

export function TripPlanner({ trip }: { trip: BusTripDetail }) {
  const { selected, totalInr, message, isHolding, pick, holdAndContinue } = useSeatSelection({
    kind: "bus", eventId: trip.id, title: `${trip.from.name} to ${trip.to.name}`, seats: trip.seats,
    nextPath: `/bus/${trip.id}/passengers`,
  });
  const boardingId = useBookingStore((s) => s.boardingId) ?? trip.boardingPoints[0]?.id ?? "";
  const droppingId = useBookingStore((s) => s.droppingId) ?? trip.droppingPoints[0]?.id ?? "";
  const setStops = useBookingStore((s) => s.setStops);

  return (
    <>
      <div className="flex flex-col lg:flex-row">
        <section aria-labelledby="seats-title" className="on-paper perf-bottom flex-1 rounded-t-ticket px-5 pb-8 pt-6 sm:px-8 lg:perf-right lg:rounded-l-ticket">
          <h2 id="seats-title" className="board-sm mb-5 text-[1.6rem]">Choose your seats</h2>
          <BusSeatMap seats={trip.seats} selected={selected} onPick={pick} />
        </section>
        <section aria-label="Boarding and dropping" className="on-paper perf-top space-y-8 rounded-b-ticket px-5 pb-7 pt-8 sm:px-8 lg:perf-left lg:w-[25rem] lg:rounded-r-ticket lg:pt-6">
          <StopPicker legend={`Board in ${trip.from.name}`} name="boarding" stops={trip.boardingPoints} value={boardingId} onChange={(id) => setStops({ boardingId: id })} />
          <StopPicker legend={`Get down in ${trip.to.name}`} name="dropping" stops={trip.droppingPoints} value={droppingId} onChange={(id) => setStops({ droppingId: id })} />
        </section>
      </div>
      <SelectionBar seatNos={selected} totalInr={totalInr} message={message} busy={isHolding}
        onContinue={() => { setStops({ boardingId, droppingId }); void holdAndContinue(); }} />
    </>
  );
}
