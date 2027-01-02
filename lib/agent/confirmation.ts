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
  + "ஆமா ஆமாம் ஆம் ஆமாங்க ஆமாம்ங்க சரி சரிங்க சரிதான் சரிதாங்க ஓகே ஓகேங்க ஓகேதான் எஸ் எஸ்ங்க கரெக்ட் கரெக்டு கன்ஃபார்ம் கன்பார்ம்"
).split(" "));
/** Clear only as a whole phrase. */
const YES_PHRASES = new Set([
  "go ahead", "book it", "do it", "please book", "book pannu", "book pannunga", "book pannidu", "book panniru",
  ...["பண்ணு", "பண்ணுங்க", "பண்ணிடு", "பண்ணிடுங்க", "பண்ணிருங்க", "பண்ணலாம்", "பண்ணிடலாம்", "செய்", "செய்யுங்க", "செய்யுங்கள்", "செய்யலாம்"].map((verb) => `புக் ${verb}`),
]);
const CANCEL_PHRASES = new Set([
  "cancel it", "cancel pannu", "cancel pannunga", "cancel pannidu", "please cancel",
  ...["பண்ணு", "பண்ணுங்க", "பண்ணிடு", "பண்ணிடுங்க", "பண்ணிருங்க", "செய்", "செய்யுங்க", "செய்யுங்கள்"].flatMap((verb) => [`கேன்சல் ${verb}`, `ரத்து ${verb}`]),
]);
/** "புக் பண்ணட்டுமா?" is answered with one word: பண்ணுங்க. */
const DO_IT = new Set(["பண்ணுங்க", "பண்ணிடுங்க", "பண்ணிருங்க", "செய்யுங்க", "செய்யுங்கள்"]);
/** Words that may sit next to a yes without changing it. */
const FILLERS = new Set((
  "i please pls voyra it pannu pannunga pannidu panniru book ticket tickets booking the go ahead do thaan dhaan nga da "
  + "புக் புக்கிங் பண்ணு பண்ணுங்க பண்ணிடு பண்ணிடுங்க பண்ணிருங்க பண்ணிக்கோங்க பண்ணலாம் பண்ணிடலாம் செய்யுங்க செய்யுங்கள் செய்யலாம் போடுங்க டிக்கெட் டிக்கெட்டை தான் தாங்க வாய்ரா"
).split(" "));
/** "Yes, book" makes no sense while cancelling, so it is not a clear yes there. */
const BOOK_WORDS = new Set(["book", "புக்", "புக்கிங்"]);
const CANCEL_FILLERS = new Set("cancel கேன்சல் ரத்து செய்".split(" "));
const NO = new Set((
  "no nope nah not dont stop wait never venda vendam vendaam venaam illa illai "
  + "வேண்டாம் வேண்டாங்க வேணாம் வேணாங்க வேண்டா வேணா இல்ல இல்லை இல்லங்க இல்லைங்க இல்லீங்க நோ நிறுத்து நிறுத்துங்க பண்ணாதீங்க பண்ணாத பண்ணாதே வெயிட் இருங்க"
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
  if (DO_IT.has(phrase)) return "yes";

  const isAllowed = (word: string) => YES.has(word)
    || (pending === "cancel" ? CANCEL_FILLERS.has(word) || (FILLERS.has(word) && !BOOK_WORDS.has(word)) : FILLERS.has(word));
  return words.some((word) => YES.has(word)) && words.every(isAllowed) ? "yes" : "unclear";
}

/** True for "no" and "illa, vendam". False for "no, change the date", which also asks for something. */
export function isOnlyNo(text: string): boolean {
  return wordsOf(text).every((word) => NO.has(word) || FILLERS.has(word) || CANCEL_FILLERS.has(word));
}

const REPEAT = new RegExp(`^(?:${[
  "(?:sorry |please |can you |could you )*(?:repeat|say) (?:it |that )?again(?: please)?", "(?:sorry |please |can you |could you )*repeat(?: that| it)?(?: please)?",
  "pardon", "come again", "(?:sorry )?what did you say", "(?:marupadi(?:yum)?|thirumba|innoru thadava) sollu(?:nga)?", "(?:enna sonneenga|puriyala|kekkala)",
  "(?:மறுபடி|மறுபடியும்|திரும்ப|திரும்பவும்|திருப்பி|இன்னொரு தடவை|இன்னொரு வாட்டி|இன்னொரு முறை|ரிப்பீட்)(?: சொல்லு| சொல்லுங்க| சொல்லுங்கள்| பண்ணு| பண்ணுங்க)?",
  "(?:என்ன சொன்னீங்க|புரியல|புரியலை|புரியலைங்க|கேக்கல|கேக்கலை|கேக்கலைங்க|கேட்கல)",
].join("|")})$`);
/** "மறுபடியும் சொல்லுங்க", "say that again". */
export const isRepeatRequest = (text: string): boolean => REPEAT.test(wordsOf(text).join(" "));
