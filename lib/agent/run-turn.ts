import "server-only";
import { takePhone } from "@/lib/domain/phone";
import { createContext, type Caller } from "./context";
import { answerInDemoMode } from "./demo/brain";
import { mentionsSecret } from "./demo/hear";
import { answerWithGemini } from "./gemini/brain";
import { GeminiUnavailable, type GeminiSettings } from "./gemini/client";
import { detectStyle, say, toSpeech, type Phrase, type Reply, type SpeechLanguage, type Style } from "./language";
import { ASK_LOGIN } from "./read-back";
import { createToolRunner } from "./tools";
import type { TurnRequest, TurnResponse } from "./types";

const AI_BUSY: Phrase = {
  en: "I am a little busy right now. Your booking is safe, so you can finish on the screen or try me again in a minute.",
  tanglish: "Ippo konjam busy ah irukken. Unga booking safe ah irukku, screen la mudikkalaam illa konja neram kazhichu kelunga.",
  ta: "இப்போது கொஞ்சம் பிஸியாக இருக்கிறேன். உங்கள் விவரங்கள் பாதுகாப்பாக உள்ளன, திரையில் முடிக்கலாம் அல்லது சிறிது நேரம் கழித்து கேளுங்கள்.",
};
const CHECK_SCREEN: Phrase = {
  en: "Please check the screen for the exact details, and tell me what you would like next.",
  tanglish: "Exact details screen la paarunga, apram enna venum nu sollunga.",
  ta: "சரியான விவரங்களைத் திரையில் பாருங்கள், அடுத்து என்ன வேண்டும் என்று சொல்லுங்கள்.",
};

const UNCLEAR_NUMBER: Phrase = {
  en: "That does not look like a full WhatsApp number. Please say all 10 digits together, or type them.",
  tanglish: "Andha WhatsApp number muzhusa illa. 10 digits um serthu sollunga, illa type pannunga.",
  ta: "அந்த வாட்ஸ்அப் எண் முழுமையாக இல்லை. 10 இலக்கங்களையும் சேர்த்துச் சொல்லுங்கள் அல்லது டைப் செய்யுங்கள்.",
};

interface TurnOptions {
  caller: Caller;
  isLoggedIn: boolean;
  /** Without settings, Voyra runs in Demo Mode. */
  gemini: GeminiSettings | null;
  now?: Date;
}

/** One message in, one answer out. Both brains share the tools, the read-back and the login step. */
export async function runTurn(request: TurnRequest, { caller, isLoggedIn, gemini, now = new Date() }: TurnOptions): Promise<TurnResponse> {
  const turn = createContext(request.booking, caller, now);
  const tools = createToolRunner(turn);
  const earlier = request.history.filter((line) => line.role === "user").map((line) => line.text);
  const style = detectStyle(request.message, earlier);
  const speak = (phrase: Phrase) => say(phrase, style, request.hasTamilVoice);
  let isBusy = false;

  // The app listens for the WhatsApp number itself, so the AI never receives one.
  const heard = takePhone(request.message);
  const isSecret = mentionsSecret(request.message);
  const phone = isSecret ? null : heard.phone;
  if (phone) turn.emit({ type: "whatsapp", phone });

  async function answer(): Promise<Reply> {
    if (heard.isUnclear && !isSecret && turn.booking.selection) return speak(UNCLEAR_NUMBER);
    if (!gemini) return speak(await answerInDemoMode(heard.rest, turn, tools, phone !== null));
    try {
      const written = await answerWithGemini(hidePhones(request), turn, tools, { style, isLoggedIn, settings: gemini });
      return written ? withVoice(written, style, request.hasTamilVoice) : speak(CHECK_SCREEN);
    } catch (error) {
      if (!(error instanceof GeminiUnavailable)) throw error;
      isBusy = true;
      return speak(AI_BUSY);
    }
  }

  const written = await answer();
  // The read-back and the login request always come from the app, whatever a brain wrote.
  const reply = turn.readBack ? speak(turn.readBack) : turn.needsLogin ? speak(ASK_LOGIN) : written;
  return { ...reply, style, actions: turn.actions, pending: turn.pending, mode: gemini ? "live" : "demo", isBusy };
}

function hidePhones(request: TurnRequest): TurnRequest {
  const hide = (text: string) => takePhone(text, "[phone number]").rest;
  return { ...request, message: hide(request.message), history: request.history.map((line) => ({ ...line, text: hide(line.text) })) };
}

function withVoice({ displayText, speechText }: { displayText: string; speechText: string }, style: Style, hasTamilVoice: boolean): Reply {
  const isTamil = style !== "en" && hasTamilVoice && /[\u0B80-\u0BFF]/.test(speechText);
  const speechLanguage: SpeechLanguage = isTamil ? "ta-IN" : "en-IN";
  return { displayText, speechText: toSpeech(speechText, speechLanguage), speechLanguage };
}
