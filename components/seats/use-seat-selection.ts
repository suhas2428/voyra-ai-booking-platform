import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { holdSeatsAction } from "@/app/actions/booking";
import { MAX_SEATS_PER_BOOKING } from "@/lib/domain/pricing";
import { canPickSeat, selectedTotal } from "@/lib/domain/seats";
import type { Seat } from "@/lib/domain/types";
import { useBookingStore } from "@/lib/store/booking-store";

interface SeatSelectionOptions { kind: "bus" | "movie"; eventId: string; title: string; seats: Seat[]; nextPath: string }

/** Shared by the bus and cinema seat pages: pick seats, hold them, move on. */
export function useSeatSelection({ kind, eventId, title, seats, nextPath }: SeatSelectionOptions) {
  const router = useRouter();
  const store = useBookingStore();
  const { select, setStep } = store;
  const [message, setMessage] = useState<string | null>(null);
  const [isHolding, setIsHolding] = useState(false);

  useEffect(() => {
    // Wait for the saved booking, or loading it would overwrite this choice.
    const openEvent = () => { select({ kind, eventId, title }); setStep("seats"); };
    if (useBookingStore.persist.hasHydrated()) openEvent();
    return useBookingStore.persist.onFinishHydration(openEvent);
  }, [kind, eventId, title, select, setStep]);

  // A saved seat may have been sold since, so only seats that are still free count.
  const isThisEvent = store.selection?.kind !== "ride" && store.selection?.eventId === eventId;
  const free = new Set(seats.filter(canPickSeat).map((seat) => seat.seatNo));
  const selected = isThisEvent ? store.seatNos.filter((seatNo) => free.has(seatNo)) : [];

  function pick(seat: Seat) {
    store.setSeats(selected);
    const added = store.toggleSeat(seat.seatNo);
    setMessage(added ? null : `You can book up to ${MAX_SEATS_PER_BOOKING} seats at a time.`);
  }

  async function holdAndContinue() {
    setIsHolding(true);
    setMessage(null);
    const result = await holdSeatsAction({ kind, eventId, seatNos: selected });
    if (!result.ok) {
      setMessage(result.error.message);
      setIsHolding(false);
      router.refresh(); // Shows the seats other people have just taken.
      return;
    }
    store.setSeats(selected);
    store.setHold(result.data);
    router.push(nextPath);
  }

  return { selected, totalInr: selectedTotal(seats, selected), message, isHolding, pick, holdAndContinue };
}
