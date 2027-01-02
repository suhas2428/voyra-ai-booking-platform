import { speakPhone } from "@/lib/domain/phone";

/** How the traveller writes: English, Tamil script, or Tamil in English letters. */
export type Style = "en" | "tanglish" | "ta";
export type SpeechLanguage = "ta-IN" | "en-IN";
/** One sentence in all three styles. */
export type Phrase = Record<Style, string>;

export interface Reply { displayText: string; speechText: string; speechLanguage: SpeechLanguage }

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

/** Uses the newest message that shows a clear style, so "ok" does not switch the language. */
export function detectStyle(message: string, earlier: readonly string[] = []): Style {
  for (const text of [message, ...[...earlier].reverse()]) {
    const style = styleOf(text);
    if (style) return style;
  }
  return "en";
}

/** Makes text easy to say: amounts and times become words a voice reads well. */
export function toSpeech(text: string, language: SpeechLanguage): string {
  const isTamil = language === "ta-IN";
  return text
    // Phone numbers are read one digit at a time.
    .replace(/\+\d{1,3}[\d ]{8,}\d/g, (phone) => speakPhone(phone.replaceAll(" ", "")))
    .replace(/₹\s?(\d[\d,]*\d|\d)/g, (_, amount: string) => `${amount.replaceAll(",", "")} ${isTamil ? "ரூபாய்" : "rupees"}`)
    .replace(/(\d{1,2}:\d{2})\s?(am|pm)/gi, (_, time: string, half: string) => {
      if (!isTamil) return `${time} ${half.toUpperCase()}`;
      const hour = Number(time.split(":")[0]) % 12 + (half.toLowerCase() === "pm" ? 12 : 0);
      const part = hour < 4 ? "இரவு" : hour < 12 ? "காலை" : hour < 16 ? "மதியம்" : hour < 19 ? "மாலை" : "இரவு";
      return `${part} ${time} மணி`;
    })
    .replace(/\s+/g, " ").trim();
}

/** Shows the traveller's own style. Speaks Tamil only when this device has a Tamil voice. */
export function say(phrase: Phrase, style: Style, hasTamilVoice: boolean): Reply {
  const speechLanguage: SpeechLanguage = style !== "en" && hasTamilVoice ? "ta-IN" : "en-IN";
  return {
    displayText: phrase[style],
    speechText: toSpeech(speechLanguage === "ta-IN" ? phrase.ta : phrase.en, speechLanguage),
    speechLanguage,
  };
}

/** "VYR4P7" becomes "V Y R 4 P 7", so each letter is heard. */
export function spellOut(code: string): string {
  return [...code].join(" ");
}
