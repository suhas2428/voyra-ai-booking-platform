import type { SpeechLanguage } from "@/lib/agent/language";

export interface Speaker {
  /** Resolves when the voice has finished, was cancelled or got stuck. */
  speak: (text: string, language: SpeechLanguage) => Promise<void>;
  cancel: () => void;
}

const LONGEST_PIECE = 160;
const MS_PER_LETTER = 110;
const START_ALLOWANCE_MS = 4_000;

/** Chrome stops long speech in the middle, so it is read in short pieces. */
export function splitForSpeech(text: string): string[] {
  const sentences = text.match(/[^.!?;]+(?:[.!?;]+(?=\s|$)|[.!?;]+|$)/g)?.map((part) => part.trim()).filter(Boolean) ?? [];
  const pieces: string[] = [];
  for (const sentence of sentences) {
    const last = pieces.at(-1);
    if (last && last.length + sentence.length < LONGEST_PIECE) pieces[pieces.length - 1] = `${last} ${sentence}`;
    else pieces.push(sentence);
  }
  return pieces;
}

function voicesFor(prefix: string): SpeechSynthesisVoice[] {
  if (typeof speechSynthesis === "undefined") return [];
  // Android writes "ta_IN", desktop browsers write "ta-IN".
  return speechSynthesis.getVoices().filter((voice) => voice.lang.replace("_", "-").toLowerCase().startsWith(prefix));
}

export const hasTamilVoice = (): boolean => voicesFor("ta").length > 0;

function pickVoice(language: SpeechLanguage): SpeechSynthesisVoice | null {
  return (language === "ta-IN" ? voicesFor("ta")[0] : voicesFor("en-in")[0] ?? voicesFor("en")[0]) ?? null;
}

export function createSpeaker(): Speaker {
  let finish: (() => void) | null = null;

  const cancel = () => {
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    finish?.();
  };

  const speak = (text: string, language: SpeechLanguage): Promise<void> => {
    cancel();
    const pieces = splitForSpeech(text);
    if (typeof speechSynthesis === "undefined" || pieces.length === 0) return Promise.resolve();
    return new Promise((resolve) => {
      // Some browsers never say that the speech has ended, so a timer makes sure the turn goes on.
      const timer = setTimeout(cancel, START_ALLOWANCE_MS + text.length * MS_PER_LETTER);
      finish = () => {
        clearTimeout(timer);
        finish = null;
        resolve();
      };
      const done = finish;
      const voice = pickVoice(language);
      pieces.forEach((piece, i) => {
        const utterance = new SpeechSynthesisUtterance(piece);
        utterance.lang = voice?.lang ?? language;
        if (voice) utterance.voice = voice;
        utterance.onerror = () => { if (finish === done) cancel(); };
        if (i === pieces.length - 1) utterance.onend = () => { if (finish === done) done(); };
        speechSynthesis.speak(utterance);
      });
    });
  };
  return { speak, cancel };
}
