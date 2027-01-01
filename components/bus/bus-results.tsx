"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { applyBusFilters, DEFAULT_BUS_FILTERS } from "@/lib/domain/bus-filters";
import type { BusResult, BusSearch } from "@/lib/domain/types";
import { useBookingStore } from "@/lib/store/booking-store";
import { VoyraPick } from "@/components/voyra/voyra-pick";
import { BusFilterBar } from "./bus-filter-bar";
import { BusTicketCard } from "./bus-ticket-card";

export function BusResults({ buses, search }: { buses: BusResult[]; search: BusSearch }) {
  const filters = useBookingStore((s) => s.busFilters);
  const setFilters = useBookingStore((s) => s.setBusFilters);
  const setSearch = useBookingStore((s) => s.setBusSearch);
  const { from, to, date } = search;
  useEffect(() => setSearch({ from, to, date }), [from, to, date, setSearch]);

  const shown = applyBusFilters(buses, filters);
  return (
    <div className="space-y-5">
      <BusFilterBar filters={filters} onChange={setFilters} shown={shown.length} total={buses.length} />
      {shown.length === 0 ? (
        <Notice title="No bus matches these filters"
          actions={<Button variant="ink" onClick={() => setFilters(DEFAULT_BUS_FILTERS)}>Show all {buses.length} buses</Button>}>
          Try a different departure time, or allow both seats and sleepers.
        </Notice>
      ) : (
        <ul className="space-y-4">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((bus) => (
              <motion.li key={bus.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
                <VoyraPick id={bus.id}><BusTicketCard bus={bus} /></VoyraPick>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
