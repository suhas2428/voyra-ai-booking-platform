import { Conversation, type ConversationHost } from "@/lib/agent/conversation";
import type { GeminiSettings } from "@/lib/agent/gemini/client";
import type { SpeechLanguage } from "@/lib/agent/language";
import { runTurn } from "@/lib/agent/run-turn";
import { turnRequestSchema } from "@/lib/agent/types";
import { confirmBooking, confirmCancellation } from "@/lib/services/bookings";
import { AppError, toResult } from "@/lib/services/errors";
import { changeBooking, EMPTY_BOOKING, type BookingData } from "@/lib/store/booking-state";
import type { TestUser } from "./booking-fixtures";

interface VoiceClientOptions { user: TestUser; gemini?: GeminiSettings; isLoggedIn?: boolean; hasTamilVoice?: boolean; recognition?: SpeechLanguage; now?: Date }

/**
 * A browser without a screen: the real conversation, the real agent and the
 * real booking services, with cookies and pages replaced by plain values.
 */
export function createVoiceClient({ user, gemini, isLoggedIn = true, hasTamilVoice = false, recognition = "en-IN", now }: VoiceClientOptions) {
  const client = { booking: { ...EMPTY_BOOKING } as BookingData, path: "/", isLoggedIn, tickets: [] as string[], confirmCalls: 0 };
  const caller = {
    holderId: async () => user.holderId,
    customer: async () => {
      if (!client.isLoggedIn) throw new AppError("LOGIN_REQUIRED");
      return user;
    },
    db: async () => user.db,
  };
  const host: ConversationHost = {
    booking: () => client.booking,
    apply: (action) => { client.booking = { ...client.booking, ...changeBooking(client.booking, action) }; },
    navigate: (path) => { client.path = path; },
    showTicket: (code) => {
      client.path = `/bookings/${code}`;
      client.tickets.push(code);
      host.apply({ type: "startOver" });
    },
    // The request goes through the same schema as the real route.
    ask: (request) => toResult(() => runTurn(turnRequestSchema.parse(JSON.parse(JSON.stringify(request))), {
      caller, isLoggedIn: client.isLoggedIn, gemini: gemini ?? null, ...(now ? { now } : {}),
    })),
    confirmBooking: (token) => { client.confirmCalls++; return toResult(() => confirmBooking(token, user.userId)); },
    confirmCancellation: (token) => { client.confirmCalls++; return toResult(() => confirmCancellation(token, user.userId)); },
    settings: () => ({ recognition, hasTamilVoice, useDemo: false }),
  };
  const conversation = new Conversation(host);
  return { client, conversation, say: async (text: string) => (await conversation.send(text)).displayText };
}
