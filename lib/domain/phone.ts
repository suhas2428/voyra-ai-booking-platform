/**
 * WhatsApp numbers are kept in international form, for example "+919876543210".
 * Ten digits without a country code are read as an Indian mobile number.
 */
const INDIAN_MOBILE = /^[6-9]\d{9}$/;
const INTERNATIONAL = /^\+[1-9]\d{7,14}$/;

/** Returns the number in international form, or null when it cannot be a mobile number. */
export function normalisePhone(typed: string): string | null {
  const text = typed.trim().replace(/[\s().-]/g, "");
  const digits = text.replace(/^(\+91|0091|91|0)(?=[6-9]\d{9}$)/, "");
  if (INDIAN_MOBILE.test(digits)) return `+91${digits}`;
  // An Indian number that reached this point has the wrong length or start.
  return INTERNATIONAL.test(text) && !text.startsWith("+91") ? text : null;
}

/** "+919876543210" becomes "+91 98765 43210". */
export function formatPhone(phone: string): string {
  return phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
}

/** Digits with spaces, so a voice reads them one by one. */
export function speakPhone(phone: string): string {
  return [...phone.replace(/^\+91(?=\d{10}$)/, "").replace("+", "")].join(" ");
}

/** Digits as people say them, in English, Tanglish and Tamil. The position is the digit. */
const DIGIT_WORDS = [
  /^(zero|oh|poojyam|poojiyam|பூஜ்யம்|பூஜ்ஜியம்)$/i, /^(one|onnu|ஒண்ணு|ஒன்று|ஒன்னு)$/i, /^(two|rendu|randu|ரெண்டு|இரண்டு)$/i,
  /^(three|moonu|munu|மூணு|மூன்று)$/i, /^(four|naalu|nalu|நாலு|நான்கு)$/i, /^(five|anju|anji|அஞ்சு|ஐந்து)$/i, /^(six|aaru|aru|ஆறு)$/i,
  /^(seven|ezhu|elu|yezhu|ஏழு)$/i, /^(eight|ettu|yettu|எட்டு)$/i, /^(nine|ombadhu|onbathu|ombathu|ஒன்பது|ஒம்பது)$/i,
];
const REPEATS: Record<string, number> = { double: 2, triple: 3 };
/** Fewer digits than this are an age, a date or a price, not an attempt at a phone number. */
const MIN_ATTEMPT = 7;

interface Token { digits: string; start: number; end: number }

/** Splits a message into groups of digits that were said one after another. */
function digitRuns(message: string): Token[][] {
  const runs: Token[][] = [[]];
  let repeat: { times: number; start: number } | null = null;
  for (const match of message.matchAll(/\+?\d+|[\p{L}\p{M}]+|[^\s-]/gu)) {
    const [word] = match;
    const end = match.index + word.length;
    const spoken = DIGIT_WORDS.findIndex((pattern) => pattern.test(word));
    const digits = /\d/.test(word) ? word : spoken >= 0 ? String(spoken) : null;
    if (digits) {
      runs.at(-1)!.push({ digits: repeat && digits.length === 1 ? digits.repeat(repeat.times) : digits, start: repeat?.start ?? match.index, end });
      repeat = null;
      continue;
    }
    const times = REPEATS[word.toLowerCase()];
    repeat = times ? { times, start: match.index } : null;
    if (!times) runs.push([]);
  }
  return runs.filter((run) => run.length > 0);
}

const joined = (tokens: Token[]) => tokens.map((token) => token.digits).join("");

/**
 * The tokens that form a phone number. An age may come before the number, as in
 * "Priya 24 98765 43210". A number said digit by digit must have exactly the
 * right length, because a wrong guess would send the ticket to a stranger.
 */
function phoneTokens(run: Token[]): Token[] | null {
  if (normalisePhone(joined(run))) return run;
  const single = run.filter((token) => normalisePhone(token.digits));
  if (single.length > 0) return single.length === 1 ? single : null;
  for (let i = 1; i < run.length; i++) {
    const rest = run.slice(i);
    if (rest.every((token) => token.digits.length >= 3) && normalisePhone(joined(rest))) return rest;
  }
  return null;
}

export interface HeardPhone {
  phone: string | null;
  /** The message with every phone number replaced. */
  rest: string;
  /** Someone tried to give a number, but digits are missing or extra. */
  isUnclear: boolean;
}

/** Finds a WhatsApp number inside a sentence, typed or spoken. */
export function takePhone(message: string, replacement = ""): HeardPhone {
  const found = new Set<string>();
  let isUnclear = false;
  let rest = message;
  // From the end, so the earlier positions stay correct.
  for (const run of digitRuns(message).reverse()) {
    const tokens = phoneTokens(run);
    const isAttempt = joined(run).replace("+", "").length >= MIN_ATTEMPT && /^[+06-9]/.test(joined(run));
    if (tokens) found.add(normalisePhone(joined(tokens))!);
    else if (isAttempt) isUnclear = true;
    else continue;
    const [first, last] = [(tokens ?? run)[0]!, (tokens ?? run).at(-1)!];
    rest = `${rest.slice(0, first.start)} ${replacement} ${rest.slice(last.end)}`;
  }
  const phone = found.size === 1 ? [...found][0]! : null;
  return { phone, rest: rest.replace(/\s+/g, " ").trim(), isUnclear: phone === null && (isUnclear || found.size > 1) };
}

/** True while someone is probably still saying a number, as in "98765" with the other half to come. */
export function isMidNumber(words: string): boolean {
  const run = digitRuns(words).at(-1);
  if (!run || words.slice(run.at(-1)!.end).trim() !== "") return false;
  const digits = joined(run).replace("+", "");
  const isDictated = digits.length >= 3 || run.length >= 2;
  return isDictated && digits.length < 10 && /^[06-9]/.test(digits);
}
