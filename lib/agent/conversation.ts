import type { Result } from "@/lib/services/errors";
import { buildCheckoutRequest, checkoutKey } from "@/lib/store/checkout-request";
import type { BookingAction, BookingData, LocalPrepared } from "@/lib/store/booking-state";
import { isOnlyNo, readAnswer } from "./confirmation";
import { detectStyle, say, type Phrase, type Reply, type SpeechLanguage, type Style } from "./language";
import {
  bookedPhrase, bookingReadBack, cancelledPhrase, NOT_BOOKED, PENDING_EXPIRED, withSpokenCode,
} from "./read-back";
import { MAX_HISTORY, MAX_MESSAGE_LENGTH, type BookingSnapshot, type Pending, type TurnRequest, type TurnResponse, type VoyraMode } from "./types";

/** What the conversation needs from the app. Tests supply their own. */
export interface ConversationHost {
  booking: () => BookingData;
  apply: (action: BookingAction) => void;
  /** Opens a page, showing another one for a moment first if `via` is given. */
  navigate: (path: string, via?: string) => void;
  /** Opens the ticket and clears the finished booking. */
  showTicket: (code: string) => void;
  ask: (request: TurnRequest) => Promise<Result<TurnResponse>>;
  confirmBooking: (token: string) => Promise<Result<{ code: string }>>;
  confirmCancellation: (token: string) => Promise<Result<{ code: string; refundInr: number }>>;
  settings: () => { recognition: SpeechLanguage; hasTamilVoice: boolean; useDemo: boolean };
}

export interface Line { id: number; role: "user" | "voyra"; text: string }
export interface ConversationState {
  lines: readonly Line[];
  /** Waiting for a clear yes. */
  pending: Pending | null;
  mode: VoyraMode | null;
  isBusy: boolean;
}

const CHANGED_MEANWHILE: Phrase = {
  en: "The booking changed on the screen, so nothing is booked yet. Ask me to check it again.",
  tanglish: "Screen la booking maariduchu, so innum book pannala. Marupadiyum check panna sollunga.",
  ta: "திரையில் விவரங்கள் மாறியுள்ளன, அதனால் இன்னும் புக் செய்யவில்லை. மீண்டும் சரிபார்க்கச் சொல்லுங்கள்.",
};
const LOGGED_IN: Phrase = {
  en: "You are logged in. What would you like to book?", tanglish: "Login aayiduchu. Enna book pannanum?", ta: "லாகின் ஆகிவிட்டது. என்ன புக் செய்ய வேண்டும்?",
};
const SEAT_MAP = /^\/(bus|shows)\/[^/?]+$/;
const KEPT_LINES = 40;

/** The choices the server needs. An ended hold and over-long typing are left out. */
export function toSnapshot(booking: BookingData): BookingSnapshot {
  const { step, busSearch, movieSearch, rideSearch, busFilters, selection, seatNos, boardingId, droppingId, hold, passengers, whatsapp, wishes } = booking;
  const clipped = Object.entries(passengers).map(([seatNo, p]) => [seatNo, { ...p, name: p.name.slice(0, 60), age: p.age.slice(0, 3) }]);
  return {
    step, busSearch, movieSearch, rideSearch, busFilters, selection, seatNos, boardingId, droppingId, whatsapp, wishes,
    hold: hold && hold.endsAtMs > Date.now() ? hold : null,
    passengers: Object.fromEntries(clipped),
  };
}

/**
 * The conversation itself: history, and the rule that only the app confirms.
 * A confirm service is called from exactly one place, confirm(), and only after
 * a clear yes or a tap on the Confirm button.
 */
export class Conversation {
  private state: ConversationState = { lines: [], pending: null, mode: null, isBusy: false };
  private readonly listeners = new Set<() => void>();
  private nextLineId = 1;
  private style: Style = "en";
  /** What to do after the traveller logs in. */
  private afterLogin: { kind: "review" | "nothing" } | { kind: "repeat"; message: string } | null = null;

  constructor(private readonly host: ConversationHost) {}

  getState = (): ConversationState => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** One message from the microphone or the text box. */
  async send(message: string): Promise<Reply> {
    const text = message.trim().slice(0, MAX_MESSAGE_LENGTH);
    const history = this.history();
    this.style = detectStyle(text, this.earlierMessages());
    this.addLine("user", text);
    this.afterLogin = null;

    const { pending } = this.state;
    if (pending) {
      const answer = readAnswer(text, pending.kind);
      if (answer === "yes") return this.confirm();
      if (answer === "no" && isOnlyNo(text)) return this.decline();
      // Anything unclear books nothing. The message may still ask for a change.
      this.update({ pending: null });
    }
    return this.askServer(text, history);
  }

  /** The Confirm button, or a clear yes. */
  async confirm(): Promise<Reply> {
    const { pending } = this.state;
    this.update({ pending: null });
    if (!pending || pending.endsAtMs <= Date.now()) return this.speak(PENDING_EXPIRED);
    if (pending.kind === "cancel") {
      const result = await this.host.confirmCancellation(pending.token);
      if (!result.ok) return this.speakPlain(result.error.message);
      const { code, refundInr } = result.data;
      this.host.navigate(`/bookings/${code}`);
      return this.speakWithCode(cancelledPhrase(code, refundInr), code);
    }

    const booking = this.host.booking();
    const request = buildCheckoutRequest(booking);
    const isUnchanged = request !== null && booking.prepared?.token === pending.token && booking.prepared.requestKey === checkoutKey(request);
    if (!isUnchanged) return this.speak(CHANGED_MEANWHILE);
    const result = await this.host.confirmBooking(pending.token);
    if (!result.ok) return this.speakPlain(result.error.message);
    this.host.showTicket(result.data.code);
    return this.speakWithCode(bookedPhrase(result.data.code), result.data.code);
  }

  /** The No button, or a clear no. */
  decline(): Reply {
    const kind = this.state.pending?.kind ?? "book";
    this.update({ pending: null });
    return this.speak(NOT_BOOKED[kind]);
  }

  /** Silence or closing the panel also books nothing. */
  dropPending(): void {
    if (this.state.pending) this.update({ pending: null });
  }

  /** True after Voyra opened the login page. The microphone rests until then. */
  isWaitingForLogin = (): boolean => this.afterLogin !== null;

  /** True while the checkout page should read its summary aloud once it is ready. */
  isWaitingToReview = (): boolean => this.afterLogin?.kind === "review";

  /** After login the checkout page prepares the booking itself; Voyra then reads it out. */
  readPrepared(prepared: LocalPrepared): Reply {
    this.afterLogin = null;
    this.update({ pending: { kind: "book", token: prepared.token, endsAtMs: prepared.endsAtMs } });
    return this.speak(bookingReadBack(prepared.summary));
  }

  /** Repeats the request that needed a login. Returns null when the checkout page speaks next. */
  async continueAfterLogin(): Promise<Reply | null> {
    const { afterLogin } = this;
    if (!afterLogin || afterLogin.kind === "review") return null;
    this.afterLogin = null;
    return afterLogin.kind === "repeat" ? this.askServer(afterLogin.message, this.history()) : this.speak(LOGGED_IN);
  }

  private async askServer(message: string, history: TurnRequest["history"]): Promise<Reply> {
    const result = await this.host.ask({ message, history, booking: toSnapshot(this.host.booking()), ...this.host.settings() });
    if (!result.ok) return this.speakPlain(result.error.message);
    const { actions, pending, displayText, speechText, speechLanguage, style, mode, isBusy } = result.data;
    this.style = style;
    for (const action of actions) {
      if (action.type === "navigate") continue;
      if (action.type === "login") this.afterLogin = action.resume === "repeat" ? { kind: "repeat", message } : { kind: action.resume };
      else this.host.apply(action);
    }
    const pages = actions.flatMap((action) => (action.type === "navigate" || action.type === "login" ? [action.path] : []));
    const last = pages.at(-1);
    // Only the last page stays open. A seat map on the way is shown for a moment, so the seats are seen lighting up.
    if (last) this.host.navigate(last, pages.slice(0, -1).findLast((path) => SEAT_MAP.test(path)));
    this.update({ pending, mode, isBusy });
    this.addLine("voyra", displayText);
    return { displayText, speechText, speechLanguage };
  }

  private speak(phrase: Phrase): Reply {
    const reply = say(phrase, this.style, this.host.settings().hasTamilVoice);
    this.addLine("voyra", reply.displayText);
    return reply;
  }
  private speakWithCode(phrase: Phrase, code: string): Reply {
    const { hasTamilVoice } = this.host.settings();
    const shown = say(phrase, this.style, hasTamilVoice);
    this.addLine("voyra", shown.displayText);
    return { ...shown, speechText: say(withSpokenCode(phrase, code), this.style, hasTamilVoice).speechText };
  }
  /** Service messages are written in simple English. */
  private speakPlain(message: string): Reply {
    return this.speak({ en: message, tanglish: message, ta: message });
  }

  private history(): TurnRequest["history"] {
    return this.state.lines.slice(-MAX_HISTORY).map(({ role, text }) => ({ role, text: text.slice(0, 1000) }));
  }
  private earlierMessages(): string[] {
    return this.state.lines.filter((line) => line.role === "user").map((line) => line.text);
  }
  private addLine(role: Line["role"], text: string): void {
    this.update({ lines: [...this.state.lines, { id: this.nextLineId++, role, text }].slice(-KEPT_LINES) });
  }
  private update(change: Partial<ConversationState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}
