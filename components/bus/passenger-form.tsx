"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BookingSteps } from "@/components/checkout/booking-steps";
import { ExpiredHold } from "@/components/checkout/expired-hold";
import { HoldBanner } from "@/components/checkout/hold-banner";
import { useStoreReady } from "@/components/layout/store-hydrator";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import type { Gender } from "@/lib/domain/types";
import { EMPTY_PASSENGER, useBookingStore, type PassengerDraft } from "@/lib/store/booking-store";
import { useSecondsLeft } from "@/lib/store/use-seconds-left";
import { passengerSchema } from "@/lib/validation/schemas";
import { seatsLabel } from "@/lib/domain/seats";

type Errors = Record<string, Partial<Record<keyof PassengerDraft, string>>>;

function findErrors(seatNos: string[], passengers: Record<string, PassengerDraft>): Errors {
  const errors: Errors = {};
  for (const seatNo of seatNos) {
    const parsed = passengerSchema.safeParse(passengers[seatNo] ?? EMPTY_PASSENGER);
    if (parsed.success) continue;
    const fields = errors[seatNo] = {} as Errors[string];
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof PassengerDraft;
      if (fields) fields[field] ??= issue.message;
    }
  }
  return errors;
}

export function PassengerForm({ tripId }: { tripId: string }) {
  const router = useRouter();
  const isReady = useStoreReady();
  const { selection, hold, passengers, setPassenger, setStep } = useBookingStore();
  const secondsLeft = useSecondsLeft(hold?.endsAtMs ?? null);
  const [errors, setErrors] = useState<Errors>({});

  if (!isReady) return <div role="status" className="skeleton h-72 rounded-ticket bg-ink-raised"><span className="sr-only">Loading</span></div>;
  if (selection?.kind !== "bus" || selection.eventId !== tripId || !hold) {
    return (
      <Notice title="Choose your seats first" actions={<LinkButton href={`/bus/${tripId}`} variant="ink">Open the seat map</LinkButton>}>
        Passenger details come after you hold at least one seat.
      </Notice>
    );
  }
  if (secondsLeft === 0) return <ExpiredHold />;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = findErrors(hold?.seatNos ?? [], passengers);
    setErrors(found);
    const [firstSeat, fields] = Object.entries(found)[0] ?? [];
    if (firstSeat && fields) {
      document.getElementById(`${Object.keys(fields)[0]}-${firstSeat}`)?.focus();
      return;
    }
    setStep("review");
    router.push("/checkout");
  }

  return (
    <>
      <BookingSteps kind="bus" current="Passengers" />
      <HoldBanner label={`${seatsLabel(hold.seatNos)} held for you`} endsAtMs={hold.endsAtMs} />
      <form onSubmit={onSubmit} noValidate>
        <div className="on-paper perf-bottom rounded-t-ticket px-5 pb-8 pt-6 sm:px-8">
          {hold.seatNos.map((seatNo) => {
            const passenger = passengers[seatNo] ?? EMPTY_PASSENGER;
            const seatErrors = errors[seatNo] ?? {};
            return (
              <fieldset key={seatNo} className="border-b border-paper-line py-5 first:pt-0 last:border-0 last:pb-0">
                <legend className="board-sm float-left mb-3 w-full text-[1.35rem]">Passenger in seat {seatNo}</legend>
                <div className="clear-both grid grid-cols-[1fr_1.4fr] gap-4 sm:grid-cols-[2fr_0.7fr_1fr]">
                  <TextField id={`name-${seatNo}`} label="Full name" autoComplete="name" wrapperClassName="col-span-2 sm:col-span-1" value={passenger.name}
                    error={seatErrors.name} onChange={(e) => setPassenger(seatNo, { name: e.target.value })} />
                  <TextField id={`age-${seatNo}`} label="Age" inputMode="numeric" maxLength={3} value={passenger.age} error={seatErrors.age}
                    onChange={(e) => setPassenger(seatNo, { age: e.target.value.replace(/\D/g, "") })} />
                  <Field id={`gender-${seatNo}`} label="Gender" error={seatErrors.gender}>
                    <select id={`gender-${seatNo}`} className="field" value={passenger.gender} aria-invalid={seatErrors.gender ? true : undefined}
                      aria-describedby={seatErrors.gender ? `gender-${seatNo}-error` : undefined}
                      onChange={(e) => setPassenger(seatNo, { gender: e.target.value as Gender | "" })}>
                      <option value="" disabled>Choose</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
                    </select>
                  </Field>
                </div>
              </fieldset>
            );
          })}
        </div>
        <div className="on-paper perf-top flex flex-wrap items-center justify-between gap-3 rounded-b-ticket px-5 pb-5 pt-6 sm:px-8">
          <LinkButton href={`/bus/${tripId}`} variant="quiet">Change seats</LinkButton>
          <Button type="submit">Review booking</Button>
        </div>
      </form>
    </>
  );
}
