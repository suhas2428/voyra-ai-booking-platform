import type { useRouter } from "next/navigation";
import { confirmBookingAction, confirmCancellationAction } from "@/app/actions/booking";
import { Conversation } from "@/lib/agent/conversation";
import type { SpeechLanguage } from "@/lib/agent/language";
import type { TurnRequest, TurnResponse } from "@/lib/agent/types";
import { ERROR_MESSAGES, type Result } from "@/lib/services/errors";
import { useBookingStore } from "@/lib/store/booking-store";
import { canListen, createRecognizer } from "@/lib/voice/recognition";
import { VoiceSession } from "@/lib/voice/session";
import { createCloudVoice } from "@/lib/voice/cloud-voice";
import { canSpeakTamilOnDevice, watchVoices } from "@/lib/voice/device-voice";
import { createSpeaker } from "@/lib/voice/speaker";

const LANGUAGE_KEY = "voyra-language";
/** How long the seat map stays open before the next page. */
const SEAT_MAP_MS = 1_800;
const ANSWER_TIMEOUT_MS = 65_000;

const SEATS_TIMEOUT_MS = 4_000;

/** Scrolls to the seats that have just lit up, once their page has opened. */
function revealSeats(seatNos: readonly string[], until = Date.now() + SEATS_TIMEOUT_MS): void {
  const seat = [...document.querySelectorAll<HTMLElement>('[data-seat][aria-pressed="true"]')]
    .find((element) => element.offsetParent && seatNos.includes(element.dataset.seat ?? ""));
  if (seat) seat.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  else if (Date.now() < until) setTimeout(() => revealSeats(seatNos, until), 100);
}

async function askServer(request: TurnRequest): Promise<Result<TurnResponse>> {
  try {
    const response = await fetch("/api/voyra", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request), signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Status ${response.status}`);
    return await response.json() as Result<TurnResponse>;
  } catch {
    return { ok: false, error: { code: "UNAVAILABLE", message: ERROR_MESSAGES.UNAVAILABLE } };
  }
}

function savedLanguage(): SpeechLanguage {
  const saved = localStorage.getItem(LANGUAGE_KEY);
  if (saved === "ta-IN" || saved === "en-IN") return saved;
  return navigator.language.startsWith("ta") ? "ta-IN" : "en-IN";
}

/** Connects the conversation and the voice session to this browser: pages, store, microphone and voice. */
export function createVoyraClient(router: ReturnType<typeof useRouter>, hasCloudVoice: boolean) {
  const settings = { language: "en-IN" as SpeechLanguage, useDemo: false };
  const cloud = hasCloudVoice ? createCloudVoice() : null;
  const canSpeakTamil = () => cloud?.isReady() === true || canSpeakTamilOnDevice();
  let hasFinishedBooking = false;
  let nextPage: ReturnType<typeof setTimeout> | undefined;

  const open = (path: string) => {
    // Opening the same page again only needs fresh data.
    if (path === location.pathname + location.search) router.refresh();
    else router.push(path);
  };
  const conversation = new Conversation({
    booking: useBookingStore.getState,
    apply: (action) => {
      useBookingStore.getState().apply(action);
      if (action.type === "seats") revealSeats(action.seatNos);
    },
    navigate: (path, via) => {
      clearTimeout(nextPage);
      open(via ?? path);
      if (via) nextPage = setTimeout(() => open(path), SEAT_MAP_MS);
    },
    showTicket: (code) => {
      clearTimeout(nextPage);
      hasFinishedBooking = true;
      router.replace(`/bookings/${code}?new=1`);
    },
    ask: askServer,
    confirmBooking: confirmBookingAction,
    confirmCancellation: confirmCancellationAction,
    settings: () => ({ recognition: settings.language, hasTamilVoice: canSpeakTamil(), useDemo: settings.useDemo }),
  });
  const session = new VoiceSession({
    createRecognizer, canListen,
    language: () => settings.language,
    speaker: createSpeaker(cloud),
    send: (message) => conversation.send(message),
    shouldRest: conversation.isWaitingForLogin,
    // No answer means no booking.
    onSilence: () => conversation.dropPending(),
  });

  return {
    conversation, session, savedLanguage, watchVoices,
    /** False on a computer without a Tamil voice, where Voyra has to speak English. */
    hasTamilVoice: () => hasCloudVoice || canSpeakTamilOnDevice(),
    setLanguage: (language: SpeechLanguage) => {
      settings.language = language;
      localStorage.setItem(LANGUAGE_KEY, language);
      if (session.getState().status === "listening") session.start();
    },
    setDemo: (useDemo: boolean) => { settings.useDemo = useDemo; },
    /** True once, after a booking made by voice, so the finished booking can be cleared. */
    takeFinishedBooking: () => {
      const wasFinished = hasFinishedBooking;
      hasFinishedBooking = false;
      return wasFinished;
    },
  };
}
export type VoyraClient = ReturnType<typeof createVoyraClient>;
