import { toSpeech } from "./pronounce";

/** How the traveller writes: English, Tamil script, or Tamil in English letters. */
export type Style = "en" | "tanglish" | "ta";
export type SpeechLanguage = "ta-IN" | "en-IN";
/** One sentence in all three styles. */
export type Phrase = Record<Style, string>;

export interface Reply {
  displayText: string;
  speechText: string;
  speechLanguage: SpeechLanguage;
  /** Spoken instead when it turns out that no Tamil voice is available. */
  englishText: string;
}

const TAMIL_SCRIPT = /[\u0B80-\u0BFF]/;
const TANGLISH_WORDS = new Set((
  "la le ku kku irunthu irundhu irunthuku lerndhu venum venam vendam vendaam venda pannu pannunga panna podu podunga "
  + "innaiku innaikku inniku naalaiku naalaikku naalai nalaiku rendu irandu moonu naalu anju oru onnu ippo eppo enna entha endha "
  + "evlo evvalavu epdi eppadi padam seri sari aama aamaa aam illa illai peru per vera maathu mathu maatthu adhu athu idhu ithu "
  + "mudhal muthal ah thaan dhaan sollu kaami kaatu iruka irukka kaalai maalai saayangaalam raathiri kammi pothum podhum nadu en enaku enakku"
).split(" "));
const ENGLISH_WORDS = new Set((
  "the is are i want need please from to for my me show find book with what which when how change cancel can you it at on and a an yes no go"
).split(" "));

function styleOf(text: string): Style | null {
  if (TAMIL_SCRIPT.test(text)) return "ta";
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.some((word) => TANGLISH_WORDS.has(word))) return "tanglish";
  // "Yes" or a name alone says nothing about style, so at least two English words are needed.
  return words.filter((word) => ENGLISH_WORDS.has(word)).length >= 2 ? "en" : null;
}

/** Someone who chose தமிழ் as the listening language gets Tamil, even if they only said "ok" so far. */
export const defaultStyle = (recognition: SpeechLanguage): Style => (recognition === "ta-IN" ? "ta" : "en");

/** Uses the newest message that shows a clear style, so "ok" does not switch the language. */
export function detectStyle(message: string, earlier: readonly string[] = [], otherwise: Style = "en"): Style {
  for (const text of [message, ...[...earlier].reverse()]) {
    const style = styleOf(text);
    if (style) return style;
  }
  return otherwise;
}

/** Shows the traveller's own style. Speaks Tamil only when a Tamil voice is available. */
export function say(phrase: Phrase, style: Style, hasTamilVoice: boolean): Reply {
  const speechLanguage: SpeechLanguage = style !== "en" && hasTamilVoice ? "ta-IN" : "en-IN";
  const englishText = toSpeech(phrase.en, "en-IN");
  return {
    displayText: phrase[style],
    speechText: speechLanguage === "ta-IN" ? toSpeech(phrase.ta, speechLanguage) : englishText,
    speechLanguage, englishText,
  };
}
