"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, signUpAction, type AuthFormState } from "@/app/actions/auth";
import { HoldBanner } from "@/components/checkout/hold-banner";
import { useStoreReady } from "@/components/layout/store-hydrator";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { InlineError, Notice } from "@/components/ui/notice";
import { useBookingStore } from "@/lib/store/booking-store";
import { seatsLabel } from "@/lib/domain/seats";

const IDLE: AuthFormState = { status: "idle", message: "", email: "" };

export function AuthForm({ mode, next, notice }: { mode: "login" | "signup"; next: string; notice?: string | undefined }) {
  const isSignup = mode === "signup";
  const [state, formAction, isPending] = useActionState(isSignup ? signUpAction : signInAction, IDLE);
  const isReady = useStoreReady();
  const hold = useBookingStore((s) => s.hold);
  const otherPath = `${isSignup ? "/login" : "/signup"}?next=${encodeURIComponent(next)}`;

  if (state.status === "check-email") {
    return <Notice title="Check your email">We sent a link to {state.email}. Open it in this browser to finish signing up, and your booking will continue.</Notice>;
  }
  return (
    <>
      {isReady && hold && next === "/checkout" && <HoldBanner label={`${seatsLabel(hold.seatNos)} held for you`} endsAtMs={hold.endsAtMs} />}
      <form action={formAction} className="on-paper perf-bottom space-y-4 rounded-ticket px-5 pb-10 pt-6 sm:px-8">
        {notice && <p role="status" className="rounded-control bg-paper-deep px-3 py-2 font-semibold">{notice}</p>}
        {state.status === "error" && <InlineError>{state.message}</InlineError>}
        <input type="hidden" name="next" value={next} />
        {isSignup && <TextField id="name" name="name" label="Full name" autoComplete="name" required minLength={2} maxLength={60} />}
        <TextField id="email" name="email" label="Email" type="email" autoComplete="email" required defaultValue={state.email} />
        <TextField id="password" name="password" label="Password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} required
          {...(isSignup ? { minLength: 8, hint: "At least 8 characters" } : {})} />
        <Button type="submit" busy={isPending} busyLabel={isSignup ? "Creating your account" : "Logging in"} className="w-full">{isSignup ? "Create account" : "Log in"}</Button>
        <p className="text-center">{isSignup ? "Already have an account?" : "New to VOYRA?"}{" "}
          <Link href={otherPath} className="font-bold underline underline-offset-4">{isSignup ? "Log in" : "Create an account"}</Link></p>
      </form>
    </>
  );
}
