"use client";

import { AnimatePresence, motion, type Variants } from "motion/react";
import { useState, type ComponentType, type KeyboardEvent } from "react";
import { BikeIcon, BusIcon, FilmIcon } from "@/components/ui/icons";
import type { BookingKind, City, Place } from "@/lib/domain/types";
import type { IsoDate } from "@/lib/domain/time";
import { BikeSearchForm } from "./bike-search-form";
import { BusSearchForm } from "./bus-search-form";
import { MovieSearchForm } from "./movie-search-form";
import { CinemaBack, CinemaFront, HighwayBack, HighwayFront, StreetBack, StreetFront } from "./scenes";
import { SEARCH_TABS } from "./search-tabs";

interface HomeHeroProps {
  cities: City[]; places: Place[]; movieCities: City[]; today: IsoDate; lastDate: IsoDate; initialTab: BookingKind;
}

const SCENES: Record<BookingKind, { Back: ComponentType; Front: ComponentType }> = {
  bus: { Back: HighwayBack, Front: HighwayFront },
  movie: { Back: CinemaBack, Front: CinemaFront },
  ride: { Back: StreetBack, Front: StreetFront },
};
const ICONS = { bus: BusIcon, movie: FilmIcon, ride: BikeIcon };

/** The front layer travels further than the back, which gives the scene depth. */
const layer = (distance: number): Variants => ({
  enter: { opacity: 0, x: distance },
  shown: { opacity: 1, x: 0, transition: { duration: 0.5, ease: [0.22, 0.8, 0.3, 1] } },
  leave: { opacity: 0, x: -distance, transition: { duration: 0.3, ease: "easeIn" } },
});
const BACK_LAYER = layer(24);
const FRONT_LAYER = layer(110);

export function HomeHero({ cities, places, movieCities, today, lastDate, initialTab }: HomeHeroProps) {
  const [tab, setTab] = useState<BookingKind>(initialTab);
  const active = SEARCH_TABS.find((t) => t.kind === tab) ?? SEARCH_TABS[0]!;
  const { Back, Front } = SCENES[tab];

  function onTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = SEARCH_TABS.findIndex((t) => t.kind === tab);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const next = SEARCH_TABS[(index + step + SEARCH_TABS.length) % SEARCH_TABS.length];
    if (step === 0 || !next) return;
    event.preventDefault();
    setTab(next.kind);
    document.getElementById(`tab-${next.kind}`)?.focus();
  }

  return (
    <section className="relative isolate flex min-h-[44rem] flex-col overflow-hidden lg:min-h-[46rem]">
      <div className="absolute inset-0 -z-10">
        <AnimatePresence initial={false}>
          <motion.div key={tab} className="absolute inset-0" initial="enter" animate="shown" exit="leave">
            <motion.div variants={BACK_LAYER} className="absolute inset-0"><Back /></motion.div>
            <motion.div variants={FRONT_LAYER} className="absolute inset-0"><Front /></motion.div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-10 pt-28 sm:pt-32">
        <h1 key={tab} className="hero-light board max-w-[13ch] text-[clamp(2.9rem,11.5vw,5.4rem)] text-paper">{active.headline}</h1>
        <p className="hero-light mt-3 max-w-[40ch] text-[1.1rem] text-paper">{active.line}</p>

        <div className="mt-auto pt-10">
          <div role="tablist" aria-label="What do you want to book?" onKeyDown={onTabKey} className="flex gap-1">
            {SEARCH_TABS.map(({ kind, label }) => {
              const TabIcon = ICONS[kind];
              const isActive = kind === tab;
              return (
                <button key={kind} id={`tab-${kind}`} type="button" role="tab" aria-selected={isActive} aria-controls="search-panel"
                  tabIndex={isActive ? 0 : -1} onClick={() => setTab(kind)}
                  className={`flex min-h-12 items-center gap-2 rounded-t-control px-4 font-bold transition-colors duration-200 sm:px-6 ${
                    isActive ? "on-paper" : "bg-ink text-paper hover:bg-ink-raised"}`}>
                  <TabIcon />{label}
                </button>
              );
            })}
          </div>
          <div id="search-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="relative overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0 } }} transition={{ duration: 0.25 }}>
                {tab === "bus" && <BusSearchForm cities={cities} today={today} lastDate={lastDate} />}
                {tab === "movie" && <MovieSearchForm cities={movieCities} today={today} lastDate={lastDate} />}
                {tab === "ride" && <BikeSearchForm cities={cities} places={places} today={today} lastDate={lastDate} />}
              </motion.div>
            </AnimatePresence>
            {/* Darkness over the ticket until the headlights pass */}
            <div aria-hidden="true" className="hero-dark pointer-events-none absolute inset-0 bg-ink" />
          </div>
        </div>
      </div>
    </section>
  );
}
