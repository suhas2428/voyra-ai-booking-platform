"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useBookingStore } from "@/lib/store/booking-store";

/** Wraps an option on screen, and marks it while Voyra is talking about it. */
export function VoyraPick({ id, className = "", children }: { id: string; className?: string; children: ReactNode }) {
  const isPicked = useBookingStore((s) => s.highlightedIds.includes(id));
  const isFirst = useBookingStore((s) => s.highlightedIds[0] === id);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isFirst) box.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [isFirst]);
  return (
    <div ref={box} data-voyra-pick={isPicked || undefined}
      className={`${className} ${isPicked ? "relative rounded-ticket outline-3 outline-offset-4 outline-vermilion" : ""}`}>
      {isPicked && <p className="absolute -top-3.5 left-4 z-10 rounded-[4px] bg-vermilion px-2 text-[0.88rem] font-bold text-ink">Voyra suggests</p>}
      {children}
    </div>
  );
}
