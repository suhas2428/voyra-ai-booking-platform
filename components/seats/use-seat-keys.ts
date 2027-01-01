import { useState, type KeyboardEvent } from "react";
import { canPickSeat, neighbourSeat, type Direction } from "@/lib/domain/seats";
import type { Seat } from "@/lib/domain/types";

const ARROWS: Record<string, Direction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

/** One Tab stop for the whole map, then arrow keys move between seats. */
export function useSeatKeys(seats: Seat[]) {
  const [focused, setFocused] = useState<string | null>(null);
  const tabStop = focused ?? seats.find(canPickSeat)?.seatNo ?? seats[0]?.seatNo ?? null;

  function onArrow(event: KeyboardEvent, seat: Seat) {
    const direction = ARROWS[event.key];
    if (!direction) return;
    event.preventDefault();
    const next = neighbourSeat(seats, seat, direction);
    if (!next) return;
    setFocused(next.seatNo);
    const map = event.currentTarget.closest("[data-seat-map]");
    map?.querySelector<HTMLButtonElement>(`[data-seat="${next.seatNo}"]`)?.focus();
  }
  return { tabStop, onArrow };
}
