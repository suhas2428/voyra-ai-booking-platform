"use client";

import { useState } from "react";
import { WheelIcon } from "@/components/ui/icons";
import { canPickSeat } from "@/lib/domain/seats";
import type { Seat } from "@/lib/domain/types";
import { SeatButton } from "./seat-button";
import { SeatLegend } from "./seat-legend";
import { useSeatKeys } from "./use-seat-keys";

interface SeatMapProps { seats: Seat[]; selected: string[]; onPick: (seat: Seat) => void }
type Deck = "lower" | "upper";

function DeckPlan({ deck, seats, selected, onPick, hasTwoDecks }: SeatMapProps & { deck: Deck; hasTwoDecks: boolean }) {
  const { tabStop, onArrow } = useSeatKeys(seats);
  const columns = Math.max(...seats.map((seat) => seat.col));
  const title = !hasTwoDecks ? "Seats" : deck === "lower" ? "Lower deck" : "Upper deck";
  return (
    <div data-seat-map role="group" aria-label={`${title}. Use the arrow keys to move between seats.`}
      className="w-full max-w-[17rem] rounded-b-[14px] rounded-t-[30px] border-2 border-ink px-3 pb-4 pt-3">
      <div className="mb-3 flex items-center justify-between border-b-2 border-dotted border-paper-line px-2 pb-2">
        <p className="font-bold">{title}</p>
        {deck === "lower" ? <span className="flex items-center gap-1 text-[0.88rem] text-faded">Driver <WheelIcon className="size-7" /></span> : <span className="text-[0.88rem] text-faded">Front</span>}
      </div>
      <div className="grid justify-between gap-y-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 2.9rem))` }}>
        {seats.map((seat) => (
          <SeatButton key={seat.seatNo} seat={seat} shape={seat.category === "seater" ? "seat" : "berth"}
            isSelected={selected.includes(seat.seatNo)} isTabStop={seat.seatNo === tabStop} onPick={onPick} onArrow={onArrow} />
        ))}
      </div>
    </div>
  );
}

/** Both decks side by side; on a phone, one deck at a time. */
export function BusSeatMap({ seats, selected, onPick }: SeatMapProps) {
  const selectedKey = selected.join();
  const [tapped, setTapped] = useState<{ deck: Deck; selectedKey: string }>({ deck: "lower", selectedKey: "" });
  const decks = (["lower", "upper"] as const)
    .map((deck) => ({ deck, seats: seats.filter((seat) => seat.deck === deck) }))
    .filter((entry) => entry.seats.length > 0);
  const hasTwoDecks = decks.length > 1;
  // Voyra may pick seats on the deck that is not open. Then that deck opens, unless a tap came later.
  const picked = seats.filter((seat) => selected.includes(seat.seatNo));
  const isPickElsewhere = picked.length > 0 && selectedKey !== tapped.selectedKey && picked.every((seat) => seat.deck !== tapped.deck);
  const openDeck = isPickElsewhere ? picked[0]?.deck : tapped.deck;

  return (
    <div>
      {hasTwoDecks && (
        <div role="group" aria-label="Show deck" className="mb-4 flex gap-2 sm:hidden">
          {decks.map(({ deck, seats: deckSeats }) => (
            <button key={deck} type="button" aria-pressed={openDeck === deck} onClick={() => setTapped({ deck, selectedKey })}
              className={`min-h-12 flex-1 rounded-control px-3 font-bold ${openDeck === deck ? "bg-ink text-paper" : "bg-paper-deep"}`}>
              {deck === "lower" ? "Lower" : "Upper"} deck <span className="font-medium">({deckSeats.filter(canPickSeat).length})</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-6 sm:justify-start">
        {decks.map(({ deck, seats: deckSeats }) => (
          <div key={deck} className={`w-full max-w-[17rem] ${hasTwoDecks && openDeck !== deck ? "max-sm:hidden" : ""}`}>
            <DeckPlan deck={deck} seats={deckSeats} selected={selected} onPick={onPick} hasTwoDecks={hasTwoDecks} />
          </div>
        ))}
      </div>
      <div className="mt-5"><SeatLegend /></div>
    </div>
  );
}
