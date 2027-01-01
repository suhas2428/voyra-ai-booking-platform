"use client";

import { motion, useReducedMotion, type Transition } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";

interface PrintedTicketProps { body: ReactNode; stub: ReactNode; isNew: boolean }

// The ticket feeds out in short bursts, like a bus conductor's machine.
const FEED_STOPS = ["-101%", "-74%", "-74%", "-46%", "-46%", "-20%", "-20%", "0%"];
const FEED: Transition = { duration: 1.9, times: [0, 0.16, 0.24, 0.42, 0.5, 0.68, 0.76, 1], ease: "linear" };
const TEAR: Transition = { delay: 2.15, duration: 0.75, times: [0, 0.35, 0.7, 1], ease: "easeOut" };

/** Prints, then tears along the perforation. The largest animation on the site. */
export function PrintedTicket({ body, stub, isNew }: PrintedTicketProps) {
  const isReduced = useReducedMotion();
  const [isPlaying] = useState(isNew);
  useEffect(() => {
    // Without "new" in the address, refreshing the page will not print again.
    if (isNew) window.history.replaceState(null, "", window.location.pathname);
  }, [isNew]);

  const animates = isPlaying && !isReduced;
  return (
    <div>
      {isPlaying && <div aria-hidden="true" className="relative z-10 mx-[-0.5rem] h-4 rounded-full border-b-4 border-amber bg-[#050e10]" />}
      <div className={`-mb-10 -mr-4 pb-10 pr-4 ${isPlaying ? "overflow-hidden" : ""}`}>
        <motion.div initial={animates ? { y: "-101%" } : false} animate={animates ? { y: FEED_STOPS } : { y: 0 }} transition={FEED}
          className="flex flex-col md:flex-row">
          <div className="on-paper perf-bottom flex-1 rounded-t-ticket px-5 pb-7 pt-6 sm:px-8 md:perf-right md:rounded-l-ticket">{body}</div>
          <motion.div initial={animates ? { rotate: 0, x: 0, y: 0 } : false} style={{ originX: 0, originY: 0 }}
            animate={animates ? { rotate: [0, 5, 1.4, 2], x: [0, 4, 12, 10], y: [0, 2, 12, 9] } : isPlaying ? { rotate: 2, x: 10, y: 9 } : {}}
            transition={animates ? TEAR : { duration: 0 }}
            className="on-paper perf-top rounded-b-ticket px-5 pb-6 pt-7 sm:px-7 md:perf-left md:w-72 md:rounded-r-ticket md:pt-6">
            {stub}
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
