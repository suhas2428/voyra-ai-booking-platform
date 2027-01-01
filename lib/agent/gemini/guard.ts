/**
 * Checks an answer written by the AI before anyone sees or hears it. A prompt
 * asks the model to behave; these checks make sure.
 */
const squash = (text: string) => text.toLowerCase().replace(/[\s\u202F\u00A0]+/g, " ");

function amountsIn(text: string): string[] {
  const matches = text.matchAll(/(?:₹|\brs\.?|\binr)\s?([\d,]+)|([\d,]+)\s?(?:rupees|rupaai|roobai|ரூபாய்|ரூ)/gi);
  return [...matches].map((match) => (match[1] ?? match[2] ?? "").replaceAll(",", "")).filter(Boolean);
}

/** Times as "9:30 pm". "9 pm" becomes "9:00 pm". */
function timesIn(text: string): string[] {
  return [...squash(text).matchAll(/(\d{1,2})(?::(\d{2}))?\s?([ap])\.?m\b/g)]
    .map(([, hour, minute, half]) => `${Number(hour)}:${minute ?? "00"} ${half}m`);
}

const codesIn = (text: string): string[] => [...text.toUpperCase().matchAll(/\bVYR\s?[A-Z0-9]{6}\b/g)].map(([code]) => code.replace(/\s/g, ""));

const SECRETS = /\b(password|passcode|otp|cvv|upi|card number|pin number|bank account)\b|பாஸ்வேர்ட்|ஓடிபி/i;
const ASKS = /\b(tell|give|share|say|enter|send|provide|what is|sollunga|kudunga|sollu)\b|சொல்லுங்க|கொடுங்க/i;
const REFUSES = /\b(never|not|don't|do not|no need|vendaam|vendam|sollaadheenga|sollatheenga)\b|வேண்டாம்|சொல்லாதீ/i;
const CLAIMS_DONE = /\b(is|are|has been|have been|got|successfully|now)\s+(booked|confirmed|cancelled|canceled)\b|\b(book|confirm|cancel) (aayi|aachu|aagi|panniten|pannitten)|(புக்|கேன்சல்|ரத்து) (ஆகிவிட்ட|ஆயிடுச்சு|பண்ணிட்டேன்|செய்யப்பட்டது)/i;
const NEGATED = /\b(nothing|not|no seat|edhuvum)\b|எதுவும்/i;

/** Returns why an answer cannot be used, or null when it is fine. */
export function findProblem(reply: string, facts: string): string | null {
  if (SECRETS.test(reply) && ASKS.test(reply) && !REFUSES.test(reply)) return "Never ask for passwords, OTPs or payment details.";

  const numbers = new Set((facts.match(/\d[\d,]*/g) ?? []).map((number) => number.replaceAll(",", "")));
  const wrongAmount = amountsIn(reply).find((amount) => !numbers.has(amount));
  if (wrongAmount) return `The amount ${wrongAmount} is not in any tool result.`;

  const knownTimes = new Set(timesIn(facts));
  const wrongTime = timesIn(reply).find((time) => !knownTimes.has(time));
  if (wrongTime) return `The time ${wrongTime} is not in any tool result.`;

  const knownCodes = new Set(codesIn(facts));
  const wrongCode = codesIn(reply).find((code) => !knownCodes.has(code));
  if (wrongCode) return `The booking ID ${wrongCode} is not in any tool result.`;

  const isListingBookings = /"status":"(confirmed|cancelled)"/.test(facts);
  if (CLAIMS_DONE.test(reply) && !NEGATED.test(reply) && !isListingBookings) return "You cannot book or cancel. Do not say it is done.";
  return null;
}
