"use client";

import { useRouter } from "next/navigation";
import { VoyraPick } from "@/components/voyra/voyra-pick";
import { Button, buttonClass } from "@/components/ui/button";
import { ExternalIcon } from "@/components/ui/icons";
import { formatInr } from "@/lib/domain/money";
import type { RideBadge, RideOption } from "@/lib/domain/rides";
import type { RideSearch } from "@/lib/domain/types";
import { useBookingStore } from "@/lib/store/booking-store";

const BADGES: Record<RideBadge, { label: string; look: string }> = {
  best: { label: "Best overall", look: "bg-ink text-paper" },
  cheapest: { label: "Cheapest", look: "bg-amber text-ink" },
  fastest: { label: "Fastest", look: "bg-vermilion text-ink" },
};

interface RideOptionsProps { options: RideOption[]; search: RideSearch; title: string }

export function RideOptions({ options, search, title }: RideOptionsProps) {
  const router = useRouter();
  const { select, setStep, setRideSearch } = useBookingStore();
  const slowest = Math.max(...options.map((option) => option.totalMin));

  function bookDemoRide(option: RideOption) {
    setRideSearch(search);
    select({ kind: "ride", search, providerId: option.providerId, title });
    setStep("review");
    router.push("/checkout");
  }

  return (
    <ul className="space-y-4">
      {options.map((option) => (
        <li key={option.providerId}><VoyraPick id={option.providerId} className="flex flex-col md:flex-row">
          <div className="on-paper perf-bottom flex-1 rounded-t-ticket px-5 pb-6 pt-5 md:perf-right md:rounded-l-ticket">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="board text-[1.9rem]">{option.providerName}</h2>
              {option.badges.map((badge) => <span key={badge} className={`rounded-[4px] px-2 py-0.5 text-[0.9rem] font-bold ${BADGES[badge].look}`}>{BADGES[badge].label}</span>)}
            </div>
            <p className="mt-1">{option.reason}</p>
            {/* Waiting and riding time on one scale, so the four options can be compared at a glance */}
            <div className="mt-4 flex h-3 overflow-hidden rounded-[2px] bg-paper-deep" aria-hidden="true">
              <span className="bg-paper-line" style={{ width: `${(option.waitMin / slowest) * 100}%` }} />
              <span className="bg-ink" style={{ width: `${(option.travelMin / slowest) * 100}%` }} />
            </div>
            <dl className="mt-2 flex gap-6 text-[0.98rem]">
              <div className="flex items-baseline gap-1.5"><dt className="text-faded">Pickup wait</dt><dd className="font-bold">{option.waitMin} min</dd></div>
              <div className="flex items-baseline gap-1.5"><dt className="text-faded">Travel</dt><dd className="font-bold">{option.travelMin} min</dd></div>
            </dl>
          </div>
          <div className="on-paper perf-top flex flex-col justify-center gap-3 rounded-b-ticket px-5 pb-5 pt-6 md:perf-left md:w-72 md:rounded-r-ticket md:pt-5">
            <p><span className="block text-[0.95rem] text-faded">Estimated fare</span><span className="board text-[2.4rem]">{formatInr(option.estimatedFareInr)}</span></p>
            <Button onClick={() => bookDemoRide(option)}><span>Book demo ride<span className="sr-only"> at {option.providerName} rates</span></span></Button>
            <a href={option.website} target="_blank" rel="noopener noreferrer" className={buttonClass("outline")}>{option.providerName} website <ExternalIcon /><span className="sr-only">(opens in a new tab)</span></a>
          </div>
        </VoyraPick></li>
      ))}
    </ul>
  );
}
