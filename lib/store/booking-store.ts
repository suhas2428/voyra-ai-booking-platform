import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { BusFilters } from "@/lib/domain/bus-filters";
import { toggleSeat } from "@/lib/domain/seats";
import type { BusSearch, MovieSearch, RideSearch, SeatHold } from "@/lib/domain/types";
import {
  changeBooking, EMPTY_BOOKING, EMPTY_PASSENGER,
  type BookingAction, type BookingData, type BookingStep, type PassengerDraft, type Selection,
} from "./booking-state";

export { EMPTY_PASSENGER };
export type { BookingStep, LocalHold, PassengerDraft, Selection } from "./booking-state";

/**
 * The one shared booking store: search, selection, seats, passengers and the
 * current step. Every page reads and writes here, and the voice agent's
 * actions arrive through the same `apply`.
 *
 * It is a convenience copy only. Prices, seat status and identity are always
 * checked again on the server.
 */
interface BookingActions {
  apply: (action: BookingAction) => void;
  setStep: (step: BookingStep) => void;
  setBusSearch: (search: BusSearch) => void;
  setMovieSearch: (search: MovieSearch) => void;
  setRideSearch: (search: RideSearch) => void;
  setBusFilters: (filters: Partial<BusFilters>) => void;
  /** Opens a trip, show or ride. Picking a different one clears the old seats. */
  select: (selection: Selection) => void;
  /** Returns false when the six-seat limit is reached. */
  toggleSeat: (seatNo: string) => boolean;
  setSeats: (seatNos: string[]) => void;
  setStops: (stops: { boardingId?: string; droppingId?: string }) => void;
  setHold: (hold: SeatHold) => void;
  setPassenger: (seatNo: string, passenger: Partial<PassengerDraft>) => void;
  setWhatsapp: (phone: string) => void;
  clearPrepared: () => void;
  reset: () => void;
}

export type BookingStore = BookingData & BookingActions;

export const useBookingStore = create<BookingStore>()(
  persist(
    (set, get) => {
      const apply = (action: BookingAction) => set((s) => changeBooking(s, action));
      return {
        ...EMPTY_BOOKING,
        apply,
        setStep: (step) => set({ step }),
        setBusSearch: (search) => apply({ type: "busSearch", search }),
        setMovieSearch: (search) => apply({ type: "movieSearch", search }),
        setRideSearch: (search) => apply({ type: "rideSearch", search }),
        setBusFilters: (filters) => apply({ type: "filters", filters }),
        select: (selection) => apply({ type: "select", selection }),
        toggleSeat: (seatNo) => {
          const seatNos = toggleSeat(get().seatNos, seatNo);
          if (seatNos) apply({ type: "seats", seatNos });
          return seatNos !== null;
        },
        setSeats: (seatNos) => apply({ type: "seats", seatNos }),
        setStops: (stops) => apply({ type: "stops", ...stops }),
        setHold: (hold) => apply({ type: "hold", hold }),
        setPassenger: (seatNo, passenger) => apply({
          type: "passengers",
          passengers: { [seatNo]: { ...EMPTY_PASSENGER, ...get().passengers[seatNo], ...passenger } },
        }),
        setWhatsapp: (phone) => apply({ type: "whatsapp", phone }),
        clearPrepared: () => set({ prepared: null }),
        reset: () => apply({ type: "startOver" }),
      };
    },
    {
      name: "voyra-booking",
      version: 3,
      // Older saved bookings have a different shape, so they start fresh.
      migrate: () => ({ ...EMPTY_BOOKING }),
      // Each browser tab keeps its own booking, and it survives the login page.
      storage: createJSONStorage(() => sessionStorage),
      // The confirmation token stays in memory only.
      partialize: (state) => ({ ...state, prepared: null, highlightedIds: [] }),
      // Loaded after the first render (see StoreHydrator) so server and browser HTML match.
      skipHydration: true,
    },
  ),
);
