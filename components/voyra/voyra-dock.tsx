"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { KeyboardIcon, MicIcon } from "@/components/ui/icons";
import { useBookingStore } from "@/lib/store/booking-store";
import { createVoyraClient, type VoyraClient } from "./voyra-client";
import { VoyraPanel } from "./voyra-panel";

/** The microphone on every page. It opens the panel and starts listening with one tap. */
export function VoyraDock({ isLoggedIn, isLive }: { isLoggedIn: boolean; isLive: boolean }) {
  const router = useRouter();
  const [voyra] = useState(() => createVoyraClient(router, isLive));
  const [openedWith, setOpenedWith] = useState<"mic" | "keyboard" | null>(null);
  const micButton = useRef<HTMLButtonElement>(null);
  useContinueAfterLogin(voyra, isLoggedIn);
  useClearFinishedBooking(voyra);
  usePauseWhenHidden(voyra);

  function open(how: "mic" | "keyboard") {
    voyra.setLanguage(voyra.savedLanguage());
    setOpenedWith(how);
    if (how === "mic") voyra.session.start();
  }
  function close() {
    voyra.session.end();
    voyra.conversation.dropPending();
    setOpenedWith(null);
    requestAnimationFrame(() => micButton.current?.focus());
  }

  if (openedWith) return <VoyraPanel voyra={voyra} isLive={isLive} startsTyping={openedWith === "keyboard"} onClose={close} />;
  return (
    <aside aria-label="Voice agent" className="voyra-dock fixed right-4 z-30 flex items-center overflow-hidden rounded-control border-2 border-ink bg-amber text-ink">
      <button ref={micButton} type="button" onClick={() => open("mic")} className="flex min-h-13 items-center gap-2 px-4 font-bold hover:bg-amber-deep focus-visible:-outline-offset-4 focus-visible:outline-ink">
        <MicIcon className="size-6" /><span><span className="max-sm:sr-only">Talk to </span>Voyra</span>
      </button>
      <button type="button" onClick={() => open("keyboard")} aria-label="Type to Voyra" className="flex min-h-13 items-center border-l-2 border-ink/25 px-3.5 hover:bg-amber-deep focus-visible:-outline-offset-4 focus-visible:outline-ink">
        <KeyboardIcon className="size-6" />
      </button>
    </aside>
  );
}

function useContinueAfterLogin({ conversation, session }: VoyraClient, isLoggedIn: boolean) {
  const prepared = useBookingStore((s) => s.prepared);
  const wasLoggedIn = useRef(isLoggedIn);
  useEffect(() => {
    if (isLoggedIn && !wasLoggedIn.current && conversation.isWaitingForLogin() && !conversation.isWaitingToReview()) {
      void session.run(() => conversation.continueAfterLogin());
    }
    wasLoggedIn.current = isLoggedIn;
  }, [isLoggedIn, conversation, session]);
  useEffect(() => {
    // The checkout page has just prepared the booking that was waiting for the login.
    if (prepared && conversation.isWaitingToReview()) void session.run(async () => conversation.readPrepared(prepared));
  }, [prepared, conversation, session]);
}

/** Clears the booking only after the ticket is open, so the checkout page never flashes as empty. */
function useClearFinishedBooking(voyra: VoyraClient) {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/bookings/") && voyra.takeFinishedBooking()) useBookingStore.getState().reset();
  }, [pathname, voyra]);
}

function usePauseWhenHidden({ session }: VoyraClient) {
  useEffect(() => {
    const onChange = () => { if (document.hidden && session.getState().status !== "thinking") session.pause(); };
    document.addEventListener("visibilitychange", onChange);
    return () => {
      document.removeEventListener("visibilitychange", onChange);
      session.end();
    };
  }, [session]);
}
