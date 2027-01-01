"use client";

import { formatInr } from "@/lib/domain/money";
import { seatCategoryLabel } from "@/lib/domain/seats";
import type { Seat } from "@/lib/domain/types";
import { SeatButton } from "./seat-button";
import { SeatLegend } from "./seat-legend";
import { useSeatKeys } from "./use-seat-keys";

interface HallSeatMapProps { seats: Seat[]; selected: string[]; onPick: (seat: Seat) => void }

export function HallSeatMap({ seats, selected, onPick }: HallSeatMapProps) {
  const { tabStop, onArrow } = useSeatKeys(seats);
  const columns = Math.max(...seats.map((seat) => seat.col));
  const categories = [...Map.groupBy(seats, (seat) => seat.category)].map(([category, group]) => ({
    category, seats: group, firstRow: Math.min(...group.map((seat) => seat.row)), priceInr: group[0]?.priceInr ?? 0,
  }));

  return (
    <div>
      <div data-seat-map role="group" aria-label="Cinema seats. Use the arrow keys to move between seats." className="mx-auto max-w-[40rem]">
        {/* The screen, seen from the seats */}
        <svg viewBox="0 0 400 34" className="mb-1 w-full" aria-hidden="true">
          <path d="M20 26Q200 2 380 26L372 33Q200 12 28 33Z" fill="#0b1f24" />
        </svg>
        <p className="mb-5 text-center text-[0.92rem] text-faded">Screen this side</p>
        {categories.map((group) => (
          <section key={group.category} className="mb-4">
            <h3 className="mb-1.5 flex justify-between border-b border-paper-line pb-0.5 text-[0.95rem] font-semibold">
              <span>{seatCategoryLabel(group.category)}</span><span>{formatInr(group.priceInr)}</span>
            </h3>
            <div className="grid items-center" style={{ gridTemplateColumns: `1.05rem repeat(${columns}, minmax(0, 1fr))` }}>
              {[...new Set(group.seats.map((seat) => seat.row))].map((row) => (
                <span key={row} aria-hidden="true" style={{ gridColumn: 1, gridRow: row - group.firstRow + 1 }} className="text-[0.85rem] font-bold text-faded">{String.fromCharCode(64 + row)}</span>
              ))}
              {group.seats.map((seat) => (
                <SeatButton key={seat.seatNo} seat={seat} shape="hall" gridRow={seat.row - group.firstRow + 1}
                  isSelected={selected.includes(seat.seatNo)} isTabStop={seat.seatNo === tabStop} onPick={onPick} onArrow={onArrow} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <SeatLegend />
    </div>
  );
}
