"use client";

import { motion } from "motion/react";
import type { KeyboardEvent } from "react";
import { formatInr } from "@/lib/domain/money";
import { canPickSeat, seatCategoryLabel } from "@/lib/domain/seats";
import type { Seat } from "@/lib/domain/types";

export type SeatShape = "berth" | "seat" | "hall";

const SHAPES: Record<SeatShape, string> = {
  berth: "h-[4.6rem] w-11 text-[0.85rem]",
  seat: "size-11 text-[0.85rem]",
  hall: "aspect-square w-full text-[0.66rem] sm:text-[0.8rem]",
};

interface SeatButtonProps {
  seat: Seat; shape: SeatShape; isSelected: boolean; isTabStop: boolean;
  /** Row inside the grid, when it differs from the seat's own row. */
  gridRow?: number;
  onPick: (seat: Seat) => void; onArrow: (event: KeyboardEvent, seat: Seat) => void;
}

export function SeatButton({ seat, shape, isSelected, isTabStop, gridRow = seat.row, onPick, onArrow }: SeatButtonProps) {
  const canPick = canPickSeat(seat);
  const look = isSelected
    ? "bg-vermilion border-vermilion text-ink font-bold"
    : canPick
      ? `bg-[#fffdf6] text-ink hover:bg-amber ${seat.category === "recliner" ? "border-ink border-2" : "border-faded"}`
      : "bg-paper-deep border-paper-deep text-faded line-through";
  const state = isSelected ? "selected" : canPick ? "available" : seat.status === "held" ? "on hold by someone else" : "sold";

  return (
    <button type="button" data-seat={seat.seatNo} aria-pressed={isSelected} aria-disabled={!canPick} tabIndex={isTabStop ? 0 : -1}
      aria-label={`${seatCategoryLabel(seat.category)} ${seat.seatNo}, ${formatInr(seat.priceInr)}, ${state}`}
      onClick={() => { if (canPick) onPick(seat); }} onKeyDown={(event) => onArrow(event, seat)}
      style={{ gridColumn: seat.col + (shape === "hall" ? 1 : 0), gridRow }}
      className={`block p-[1.5px] ${shape === "hall" ? "" : "justify-self-center"} ${canPick ? "" : "cursor-not-allowed"}`}>
      <motion.span animate={{ scale: isSelected ? [1, 1.18, 1] : 1 }} transition={{ type: "tween", duration: isSelected ? 0.26 : 0.12, ease: "easeOut" }}
        className={`relative flex items-center justify-center border-[1.5px] transition-colors duration-150 ${SHAPES[shape]} ${shape === "hall" ? "rounded-t-[6px] rounded-b-[2px]" : "rounded-[6px]"} ${look}`}>
        {shape === "berth" && <span aria-hidden="true" className={`absolute inset-x-1.5 top-1.5 h-2.5 rounded-[3px] ${isSelected ? "bg-ink/25" : "bg-paper-deep"} ${canPick ? "" : "bg-paper-line"}`} />}
        {seat.seatNo}
      </motion.span>
    </button>
  );
}
