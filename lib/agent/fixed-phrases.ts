import * as phrases from "./demo/phrases";
import { ASK, join } from "./demo/phrases";
import type { Phrase, Style } from "./language";
import { ASK_LOGIN, NOT_BOOKED, PENDING_EXPIRED, UNCLEAR_NUMBER } from "./read-back";

const PASSENGER = ["name", "age", "gender"] as const;

/** The questions Gemini should ask in exactly these words. */
export const STANDARD_QUESTIONS: Record<string, Phrase> = {
  ...ASK,
  only_passenger: phrases.askPassenger(1, 1, "", PASSENGER),
  first_passenger_of_several: phrases.askPassenger(1, 2, "", PASSENGER),
  second_passenger: phrases.askPassenger(2, 2, "", PASSENGER),
};

/**
 * Sentences that never change. They were recorded once with the natural voice
 * (npm run voice:record), so most of a conversation needs no online voice.
 */
export const FIXED_PHRASES: readonly Phrase[] = [
  ...Object.values(STANDARD_QUESTIONS),
  join(phrases.NOT_UNDERSTOOD, ASK.kind), join(phrases.STARTED_OVER, ASK.kind),
  join(phrases.SMALL_TALK.hello, ASK.kind), join(phrases.SMALL_TALK.who, ASK.kind), join(phrases.SMALL_TALK.hearing, ASK.kind), phrases.SMALL_TALK.thanks,
  phrases.SAFE_SECRET, ASK_LOGIN, NOT_BOOKED.book, NOT_BOOKED.cancel, PENDING_EXPIRED, UNCLEAR_NUMBER,
];

/** The same words, whatever the punctuation. */
export const isSameText = (a: string, b: string): boolean => plainWords(a) === plainWords(b);
const plainWords = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu, " ").trim();

/** The fixed sentence that Gemini copied, if it did. */
export const findFixedPhrase = (text: string, style: Style): Phrase | undefined =>
  FIXED_PHRASES.find((phrase) => isSameText(phrase[style], text));
