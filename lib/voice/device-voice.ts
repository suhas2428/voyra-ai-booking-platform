import type { SpeechLanguage } from "@/lib/agent/language";

const LONGEST_PIECE = 160;
const MS_PER_LETTER = 110;
const START_ALLOWANCE_MS = 4_000;
const VOICES_TIMEOUT_MS = 1_500;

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

type VoiceFacts = Pick<SpeechSynthesisVoice, "lang" | "name">;
const NATURAL = /natural|neural|online|premium|enhanced|google|siri/i;
const ROBOTIC = /espeak|compact|eloquence/i;
/** Best first. The accent matters most, then how human the voice is. */
const ACCENTS: Record<SpeechLanguage, readonly string[]> = { "ta-IN": ["ta-in", "ta"], "en-IN": ["en-in", "en-gb", "en"] };

/**
 * A device often has several voices for one language, and the first is rarely
 * the clearest. Returns null when none speaks the language.
 */
export function chooseVoice<T extends VoiceFacts>(voices: readonly T[], language: SpeechLanguage): T | null {
  const accents = ACCENTS[language];
  const scored = voices.flatMap((voice) => {
    // Android writes "ta_IN", desktop browsers write "ta-IN".
    const lang = voice.lang.replace("_", "-").toLowerCase();
    const accent = accents.findIndex((prefix) => lang.startsWith(prefix));
    if (accent === -1) return [];
    return [{ voice, score: (accents.length - accent) * 2 + (NATURAL.test(voice.name) ? 1 : 0) - (ROBOTIC.test(voice.name) ? 10 : 0) }];
  });
  return scored.sort((a, b) => b.score - a.score)[0]?.voice ?? null;
}

const hasSpeech = () => typeof speechSynthesis !== "undefined";
const deviceVoices = (): SpeechSynthesisVoice[] => (hasSpeech() ? speechSynthesis.getVoices() : []);
export const canSpeakTamilOnDevice = (): boolean => chooseVoice(deviceVoices(), "ta-IN") !== null;

/** Chrome and Android load their voices a moment after the page. */
export function watchVoices(onChange: () => void): () => void {
  if (!hasSpeech()) return () => {};
  speechSynthesis.addEventListener("voiceschanged", onChange);
  return () => speechSynthesis.removeEventListener("voiceschanged", onChange);
}

/** Without this wait, the first answer could use the wrong voice. */
export function whenVoicesReady(): Promise<void> {
  if (!hasSpeech() || deviceVoices().length > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      stop();
      clearTimeout(timer);
      resolve();
    };
    const stop = watchVoices(done);
    const timer = setTimeout(done, VOICES_TIMEOUT_MS);
  });
}

export function createDeviceVoice() {
  let finish: (() => void) | null = null;

  const cancel = () => {
    if (hasSpeech()) speechSynthesis.cancel();
    finish?.();
  };

  const speak = (text: string, language: SpeechLanguage): Promise<void> => {
    cancel();
    const pieces = splitForSpeech(text);
    if (!hasSpeech() || pieces.length === 0) return Promise.resolve();
    return new Promise((resolve) => {
      // Some browsers never say that the speech has ended, so a timer makes sure the turn goes on.
      const timer = setTimeout(cancel, START_ALLOWANCE_MS + text.length * MS_PER_LETTER);
      finish = () => {
        clearTimeout(timer);
        finish = null;
        resolve();
      };
      const done = finish;
      const voice = chooseVoice(deviceVoices(), language);
      pieces.forEach((piece, i) => {
        const utterance = new SpeechSynthesisUtterance(piece);
        utterance.lang = voice?.lang ?? language;
        if (voice) utterance.voice = voice;
        // Device voices hurry through Tamil.
        utterance.rate = language === "ta-IN" ? 0.92 : 0.97;
        utterance.onerror = () => { if (finish === done) cancel(); };
        if (i === pieces.length - 1) utterance.onend = () => { if (finish === done) done(); };
        speechSynthesis.speak(utterance);
      });
    });
  };
  return { speak, cancel };
}
