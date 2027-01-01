"use client";

import { ClockIcon } from "@/components/ui/icons";
import { formatCountdown } from "@/lib/domain/time";
import { useSecondsLeft } from "@/lib/store/use-seconds-left";

const HURRY_SECONDS = 60;

/** The live countdown. It turns vermilion in the last minute and tells screen readers once. */
export function HoldBanner({ label, endsAtMs }: { label: string; endsAtMs: number }) {
  const secondsLeft = useSecondsLeft(endsAtMs);
  if (secondsLeft === null || secondsLeft === 0) return null;
  const isHurry = secondsLeft <= HURRY_SECONDS;
  return (
    <div className={`sticky top-2 z-10 mb-5 flex items-center justify-between gap-3 rounded-control px-4 py-2 transition-colors duration-300 ${isHurry ? "bg-vermilion text-ink" : "bg-ink-raised text-paper"}`}>
      <p className="flex min-w-0 items-center gap-2 font-semibold"><ClockIcon className="shrink-0" /><span className="truncate">{label}</span></p>
      <p role="timer" className="board text-[1.5rem]">{formatCountdown(secondsLeft)}</p>
      <span role="status" className="sr-only">{isHurry ? "Less than one minute left" : ""}</span>
    </div>
  );
}
