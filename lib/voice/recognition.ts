import type { SpeechLanguage } from "@/lib/agent/language";

/** The part of the browser's SpeechRecognition that Voyra uses. TypeScript does not ship these types. */
export interface RecognitionResultEvent { results: ArrayLike<ArrayLike<{ transcript: string }>> }
export interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}
type RecognizerClass = new () => Recognizer;

/** Chrome, Edge and Safari still use the webkit name. Firefox has neither. */
function recognizerClass(): RecognizerClass | null {
  if (typeof window === "undefined") return null;
  const browser = window as unknown as { SpeechRecognition?: RecognizerClass; webkitSpeechRecognition?: RecognizerClass };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? null;
}

export const canListen = (): boolean => recognizerClass() !== null;

export function createRecognizer(language: SpeechLanguage): Recognizer {
  const Recognition = recognizerClass();
  if (!Recognition) throw new Error("This browser has no speech recognition.");
  const recognizer = new Recognition();
  recognizer.lang = language;
  // Chrome on Android has no reliable continuous mode, so the session restarts short ones instead.
  recognizer.continuous = false;
  recognizer.interimResults = true;
  recognizer.maxAlternatives = 1;
  return recognizer;
}
