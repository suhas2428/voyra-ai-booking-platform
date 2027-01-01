/**
 * Decides whether an answer is a clear yes. It is an allow-list on purpose:
 * one unknown word ("yes but change the seat") makes the answer unclear, and
 * an unclear answer never books anything. No AI is involved in this decision.
 */
export type Answer = "yes" | "no" | "unclear";
export type PendingKind = "book" | "cancel";

const YES = new Set((
  "yes yeah yep yup ok okay sure confirm confirmed correct proceed "
  + "aama aamaa aamaam aamam ama aam seri sari "
  + "ஆமா ஆமாம் ஆம் சரி ஓகே ஓகேங்க எஸ் கன்ஃபார்ம் கன்பார்ம்"
).split(" "));
/** Clear only as a whole phrase. */
const YES_PHRASES = new Set([
  "go ahead", "book it", "do it", "please book", "book pannu", "book pannunga", "book pannidu", "book panniru",
  "புக் பண்ணு", "புக் பண்ணுங்க", "புக் பண்ணிடு",
]);
const CANCEL_PHRASES = new Set([
  "cancel it", "cancel pannu", "cancel pannunga", "cancel pannidu", "please cancel",
  "கேன்சல் பண்ணு", "கேன்சல் பண்ணுங்க", "ரத்து செய்", "ரத்து பண்ணு",
]);
/** Words that may sit next to a yes without changing it. */
const FILLERS = new Set((
  "i please pls voyra it pannu pannunga pannidu panniru book ticket tickets booking the go ahead do thaan dhaan nga da "
  + "புக் பண்ணு பண்ணுங்க பண்ணிடு டிக்கெட் பண்ணலாம்"
).split(" "));
/** "Yes, book" makes no sense while cancelling, so it is not a clear yes there. */
const BOOK_WORDS = new Set(["book", "புக்"]);
const CANCEL_FILLERS = new Set("cancel கேன்சல் ரத்து செய்".split(" "));
const NO = new Set((
  "no nope nah not dont stop wait never venda vendam vendaam venaam illa illai "
  + "வேண்டாம் வேணாம் இல்ல இல்லை நோ நிறுத்து"
).split(" "));

function wordsOf(text: string): string[] {
  return text.toLowerCase().replace(/['’]/g, "").match(/[\p{L}\p{M}\d]+/gu) ?? [];
}

export function readAnswer(text: string, pending: PendingKind): Answer {
  const words = wordsOf(text);
  if (words.length === 0) return "unclear";
  const phrase = words.join(" ");
  if (words.some((word) => NO.has(word))) return "no";
  // "Cancel" means yes when cancelling a ticket, but no when booking one.
  if (pending === "book" && words.some((word) => CANCEL_FILLERS.has(word))) return "no";
  if (text.includes("?")) return "unclear";
  if (YES_PHRASES.has(phrase) && pending === "book") return "yes";
  if (CANCEL_PHRASES.has(phrase) && pending === "cancel") return "yes";

  const isAllowed = (word: string) => YES.has(word)
    || (pending === "cancel" ? CANCEL_FILLERS.has(word) || (FILLERS.has(word) && !BOOK_WORDS.has(word)) : FILLERS.has(word));
  return words.some((word) => YES.has(word)) && words.every(isAllowed) ? "yes" : "unclear";
}

/** True for "no" and "illa, vendam". False for "no, change the date", which also asks for something. */
export function isOnlyNo(text: string): boolean {
  return wordsOf(text).every((word) => NO.has(word) || FILLERS.has(word) || CANCEL_FILLERS.has(word));
}
