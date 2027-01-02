"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { confirmBookingAction, prepareBookingAction } from "@/app/actions/booking";
import { useStoreReady } from "@/components/layout/store-hydrator";
import { PriceLines, TicketBody, TicketHalves } from "@/components/ticket/ticket";
import { Button, LinkButton } from "@/components/ui/button";
import { InlineError, Notice } from "@/components/ui/notice";
import { formatInr } from "@/lib/domain/money";
import { formatPhone } from "@/lib/domain/phone";
import type { ServiceError } from "@/lib/services/errors";
import { useBookingStore } from "@/lib/store/booking-store";
import type { PrepareBookingInput } from "@/lib/validation/schemas";
import { buildCheckoutRequest, checkoutKey } from "@/lib/store/checkout-request";
import { useSecondsLeft } from "@/lib/store/use-seconds-left";
import { BookingSteps } from "./booking-steps";
import { ExpiredHold } from "./expired-hold";
import { HoldBanner } from "./hold-banner";
import { WhatsappForm } from "./whatsapp-form";
import { seatsLabel } from "@/lib/domain/seats";

export function Checkout() {
  const router = useRouter();
  const isReady = useStoreReady();
  const booking = useBookingStore();
  const { selection, hold, whatsapp, setWhatsapp, step, setStep, apply, clearPrepared, reset } = booking;
  const [error, setError] = useState<ServiceError | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const [isChangingNumber, setIsChangingNumber] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = isReady ? buildCheckoutRequest(booking) : null;
  const requestKey = request ? checkoutKey(request) : null;
  // A summary counts only for exactly these booking details.
  const prepared = booking.prepared?.requestKey === requestKey ? booking.prepared : null;
  const secondsLeft = useSecondsLeft(prepared?.endsAtMs ?? (selection?.kind === "ride" ? null : hold?.endsAtMs) ?? null);

  useEffect(() => {
    if (!requestKey) return;
    setStep("review");
    const ready = useBookingStore.getState().prepared;
    // Voyra may have prepared this booking already. Preparing twice would cancel the summary it is reading out.
    if (ready?.requestKey === requestKey && ready.endsAtMs > Date.now()) return;
    let isCurrent = true; // Ignores the answer if a newer request has replaced this one.
    void prepareBookingAction(JSON.parse(requestKey) as PrepareBookingInput).then((result) => {
      if (!isCurrent) return;
      if (!result.ok) {
        if (result.error.code === "LOGIN_REQUIRED") router.push("/login?next=/checkout");
        setError(result.error);
        return;
      }
      setError(null);
      apply({ type: "prepared", prepared: result.data, requestKey });
    });
    return () => { isCurrent = false; };
  }, [requestKey, attempt, apply, setStep, router]);

  function reviewAgain() {
    clearPrepared();
    setError(null);
    setAttempt((n) => n + 1);
  }

  async function pay() {
    if (!prepared) return;
    setIsPaying(true);
    const result = await confirmBookingAction(prepared.token);
    if (!result.ok) {
      setIsPaying(false);
      setError(result.error);
      return;
    }
    router.replace(`/bookings/${result.data.code}?new=1`);
  }

  // Forget the finished booking only after leaving, so this page never flashes "nothing to check out".
  useEffect(() => () => {
    if (isPaying) reset();
  }, [isPaying, reset]);

  if (!isReady) return <ReviewSkeleton />;
  if (!selection) {
    return <Notice title="Nothing to check out yet" actions={<LinkButton href="/" variant="ink">Start a booking</LinkButton>}>Choose a bus, a film or a bike ride first.</Notice>;
  }

  const isSeatBooking = selection.kind !== "ride";
  const isExpired = (error && ["HOLD_EXPIRED", "TOKEN_EXPIRED", "TOKEN_INVALID"].includes(error.code)) || (secondsLeft === 0 && !isPaying) || (isSeatBooking && !hold);
  if (isExpired) {
    return isSeatBooking ? <ExpiredHold onHeldAgain={reviewAgain} /> : (
      <Notice tone="error" title="This estimate is more than 5 minutes old" actions={<Button variant="ink" onClick={reviewAgain}>Get a fresh estimate</Button>}>Traffic changes the fare, so VOYRA works it out again. Nothing was booked.</Notice>
    );
  }
  const backPath = selection.kind === "ride" ? `/bike?${new URLSearchParams({ ...selection.search })}`
    : selection.kind === "bus" ? `/bus/${selection.eventId}/passengers` : `/shows/${selection.eventId}`;
  if (!whatsapp || isChangingNumber) {
    return (
      <>
        <BookingSteps kind={selection.kind} current="Review" />
        {hold && isSeatBooking && <HoldBanner label={`${seatsLabel(hold.seatNos)} held for you`} endsAtMs={hold.endsAtMs} />}
        <WhatsappForm saved={whatsapp} onCancel={whatsapp ? () => setIsChangingNumber(false) : undefined}
          onSave={(phone) => { setWhatsapp(phone); setIsChangingNumber(false); }} />
      </>
    );
  }
  if (error && !prepared) {
    return <Notice tone="error" title="We could not prepare this booking" actions={<><Button variant="ink" onClick={reviewAgain}>Try again</Button><LinkButton variant="outline" href={backPath}>Go back</LinkButton></>}>{error.message}</Notice>;
  }
  if (!prepared) return <ReviewSkeleton />;

  const { summary } = prepared;
  const isPaymentStep = step === "payment";
  return (
    <>
      <BookingSteps kind={selection.kind} current={isPaymentStep ? "Payment" : "Review"} />
      <HoldBanner label={isSeatBooking ? `${seatsLabel(summary.seats.map((s) => s.seatNo))} held for you` : "Estimate valid for"} endsAtMs={prepared.endsAtMs} />
      <TicketHalves
        body={<><TicketBody summary={summary} /><p className="mt-4 text-[0.95rem] text-faded">Booked by {summary.bookedBy}</p>
          <p className="text-[0.95rem]">PDF ticket for WhatsApp <span className="font-bold">{formatPhone(whatsapp)}</span>{" "}
            <button type="button" disabled={isPaying} onClick={() => setIsChangingNumber(true)} className="min-h-11 px-1 font-bold underline underline-offset-4">Change number</button></p></>}
        stub={
          <div className="flex h-full flex-col justify-end gap-4">
            <PriceLines summary={summary} />
            {isPaymentStep ? (
              <section aria-labelledby="payment-title" className="space-y-3">
                <h2 id="payment-title" className="board-sm text-[1.35rem]">Demo payment</h2>
                <p className="text-[0.95rem] text-faded">No money moves. VOYRA never asks for card, UPI or bank details.</p>
                {error && <InlineError>{error.message}</InlineError>}
                <Button onClick={pay} busy={isPaying} busyLabel="Booking your ticket" className="w-full">Pay {formatInr(summary.totalInr)} (demo)</Button>
                <Button variant="quiet" onClick={() => setStep("review")} disabled={isPaying}>Back to review</Button>
              </section>
            ) : (
              <div className="space-y-3">
                <Button onClick={() => setStep("payment")} className="w-full">Go to demo payment</Button>
                <LinkButton href={backPath} variant="quiet">{selection.kind === "bus" ? "Change passengers" : selection.kind === "movie" ? "Change seats" : "Choose another ride"}</LinkButton>
              </div>
            )}
          </div>
        }
      />
    </>
  );
}

function ReviewSkeleton() {
  return (
    <div role="status" className="skeleton flex flex-col md:flex-row">
      <span className="sr-only">Preparing your booking</span>
      <div className="h-72 flex-1 rounded-l-ticket bg-ink-line md:perf-right" /><div className="h-40 rounded-r-ticket bg-ink-line md:h-72 md:w-72 md:perf-left" />
    </div>
  );
}
