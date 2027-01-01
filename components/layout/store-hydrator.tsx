"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useBookingStore } from "@/lib/store/booking-store";

/** Loads the saved booking once the page is in the browser. */
export function StoreHydrator() {
  useEffect(() => {
    if (!useBookingStore.persist.hasHydrated()) void useBookingStore.persist.rehydrate();
  }, []);
  return null;
}

/** False until the saved booking has been read, so pages do not flash an empty state. */
export function useStoreReady(): boolean {
  return useSyncExternalStore(
    (onChange) => useBookingStore.persist.onFinishHydration(onChange),
    () => useBookingStore.persist.hasHydrated(),
    () => false,
  );
}
