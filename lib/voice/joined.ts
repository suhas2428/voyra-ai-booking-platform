import type { SpeechLanguage } from "@/lib/agent/language";
import recordings from "./recordings.json";

/**
 * Builds a whole sentence from recorded parts, such as "எழுநூத்தி" +
 * "தொண்ணூறு" + "ரூபாய்". Prices and times then need neither Google's voice nor
 * a Tamil voice on the device.
 */
export interface Part { /** File name of the recording. */ name: string; /** Silence after it, in seconds. */ pauseS: number }

const RECORDINGS: Record<SpeechLanguage, Record<string, string>> = recordings;
/** Said for a part that was never recorded, such as a passenger's name. */
export const SEE_SCREEN = "மத்த விவரம் ஸ்க்ரீன்ல இருக்கு, பாருங்க.";
export const SEE_NAME = "பயணி பேரு ஸ்க்ரீன்ல சரியா இருக்கான்னு பாருங்க.";

const WORD_GAP_S = 0;
const COMMA_S = 0.14;
const SENTENCE_S = 0.32;
const pauseAfter = (word: string) => (/[.?!;:]$/.test(word) ? SENTENCE_S : word.endsWith(",") ? COMMA_S : WORD_GAP_S);

export const sameWords = (text: string): string => text.replace(/[.,?!;:]+/g, " ").replace(/\s+/g, " ").trim();
type Library = ReadonlyMap<string, string>;
export const libraryOf = (list: Record<string, string>): Library => new Map(Object.entries(list).map(([text, name]) => [sameWords(text), name]));
const tamil = libraryOf(RECORDINGS["ta-IN"]);

/** The fewest recordings that say these words, or null. Fewer parts sound smoother. */
function cover(text: string, library: Library): Part[] | null {
  const words = text.split(/\s+/).filter((word) => sameWords(word));
  const longest = Math.max(1, ...[...library.keys()].map((key) => key.split(" ").length));
  const best: (Part[] | null)[] = [[]];
  for (let end = 1; end <= words.length; end++) {
    best[end] = null;
    for (let start = Math.max(0, end - longest); start < end; start++) {
      const before = best[start];
      const name = library.get(sameWords(words.slice(start, end).join(" ")));
      if (!before || name === undefined || (best[end] && best[end]!.length <= before.length + 1)) continue;
      best[end] = [...before, { name, pauseS: pauseAfter(words[end - 1]!) }];
    }
  }
  return best[words.length] ?? null;
}

const sentencesOf = (text: string) => text.match(/[^.?!]+[.?!]*/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];

/** Every word, or null when one of them was never recorded. */
export const joinAll = (text: string, library: Library = tamil): Part[] | null => cover(text, library);

/**
 * As much as possible. A sentence with an unknown word is replaced by a hint to
 * look at the screen, so a wrong or half sentence is never heard.
 */
export function joinMost(text: string, library: Library = tamil): Part[] {
  let isHinted = false;
  const hint = (sentence: string) => {
    if (isHinted) return [];
    isHinted = true;
    return cover(sentence, library) ?? [];
  };
  return sentencesOf(text).flatMap((sentence) => {
    const whole = cover(sentence, library);
    if (whole) return whole;
    if (/^பேரு /.test(sentence)) return cover(SEE_NAME, library) ?? [];
    // "கவிதா வயசு என்ன?" still makes sense without the name.
    const question = /(?:வயசு|ஆணா).*$/.exec(sentence);
    return (question && cover(question[0], library)) || hint(SEE_SCREEN);
  });
}
