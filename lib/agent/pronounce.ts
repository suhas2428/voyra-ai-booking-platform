import { speakPhone } from "@/lib/domain/phone";
import type { SpeechLanguage } from "./language";
import { withTamilNames } from "./tamil/names";
import { clockInTamil, numberInTamil, ordinalInTamil, TAMIL_DIGITS } from "./tamil/numbers";

/**
 * Turns what the screen shows into what a person would say. Voices read
 * "Sun, 3 Jan, 11:35 pm, U11" badly, and a Tamil voice reads English names
 * badly, so both are written out first.
 */
const DAYS: Record<string, { en: string; ta: string }> = {
  Sun: { en: "Sunday", ta: "ஞாயித்துக்கிழமை" }, Mon: { en: "Monday", ta: "திங்கட்கிழமை" }, Tue: { en: "Tuesday", ta: "செவ்வாய்க்கிழமை" }, Wed: { en: "Wednesday", ta: "புதன்கிழமை" },
  Thu: { en: "Thursday", ta: "வியாழக்கிழமை" }, Fri: { en: "Friday", ta: "வெள்ளிக்கிழமை" }, Sat: { en: "Saturday", ta: "சனிக்கிழமை" },
};
const MONTHS: Record<string, { en: string; ta: string }> = {
  Jan: { en: "January", ta: "ஜனவரி" }, Feb: { en: "February", ta: "பிப்ரவரி" }, Mar: { en: "March", ta: "மார்ச்" }, Apr: { en: "April", ta: "ஏப்ரல்" },
  May: { en: "May", ta: "மே" }, Jun: { en: "June", ta: "ஜூன்" }, Jul: { en: "July", ta: "ஜூலை" }, Aug: { en: "August", ta: "ஆகஸ்ட்" },
  Sep: { en: "September", ta: "செப்டம்பர்" }, Oct: { en: "October", ta: "அக்டோபர்" }, Nov: { en: "November", ta: "நவம்பர்" }, Dec: { en: "December", ta: "டிசம்பர்" },
};
const DATE = new RegExp(`\\b(${Object.keys(DAYS).join("|")}), (\\d{1,2}) (${Object.keys(MONTHS).join("|")})t?\\b`, "g");
const LETTERS: Record<string, string> = {
  A: "ஏ", B: "பி", C: "சி", D: "டி", E: "இ", F: "எஃப்", G: "ஜி", H: "எச்", I: "ஐ", J: "ஜே", K: "கே", L: "எல்", M: "எம்",
  N: "என்", O: "ஓ", P: "பி", Q: "க்யூ", R: "ஆர்", S: "எஸ்", T: "டி", U: "யூ", V: "வி", W: "டபிள்யூ", X: "எக்ஸ்", Y: "ஒய்", Z: "இசட்",
};
const CODE = /\bVYR[A-Z0-9]{6}\b/g;
const SEAT = /\b([A-J]|[LU])(\d{1,2})\b|\b(\d{1,2})([A-E])\b/g;
const PHONE = /\+\d{1,3}[\d ]{8,}\d/g;

/** Groups with a small pause, so each letter and digit is heard: "V Y R, 4 P 7, K 2 M". */
function spell(text: string, groupSize: number, say: (sign: string) => string): string {
  const groups = text.match(new RegExp(`.{1,${groupSize}}`, "g")) ?? [];
  return groups.map((group) => [...group].map(say).join(" ")).join(", ");
}
const signInTamil = (sign: string) => LETTERS[sign] ?? TAMIL_DIGITS[Number(sign)] ?? sign;
const digitsOf = (phone: string) => speakPhone(phone.replaceAll(" ", "")).replaceAll(" ", "");

export function toSpeech(text: string, language: SpeechLanguage): string {
  return (language === "ta-IN" ? inTamil(text) : inEnglish(text)).replace(/\s+/g, " ").trim();
}

function inEnglish(text: string): string {
  return text
    .replace(PHONE, (phone) => spell(digitsOf(phone), 5, (sign) => sign))
    .replace(CODE, (code) => spell(code, 3, (sign) => sign))
    .replace(DATE, (_, day: string, date: string, month: string) => `${DAYS[day]!.en}, ${date} ${MONTHS[month]!.en}`)
    .replace(/₹\s?(\d[\d,]*\d|\d)/g, (_, amount: string) => `${amount.replaceAll(",", "")} rupees`)
    .replace(/(\d{1,2}:\d{2})\s?(am|pm)/gi, (_, time: string, half: string) => `${time.replace(":00", "")} ${half.toUpperCase()}`)
    .replace(/\b1 min\b/g, "1 minute").replace(/\bmin\b/g, "minutes")
    .replace(SEAT, (_, row?: string, seat?: string, line?: string, place?: string) => (row ? `${row} ${seat}` : `${line} ${place}`))
    .replace(/ \/ /g, " and ")
    // An English voice skips Tamil letters, so a name such as பிரியா is written in English letters.
    .replace(/[\u0B80-\u0BFF]+/g, romanise);
}

function inTamil(text: string): string {
  return withTamilNames(text)
    .replace(PHONE, (phone) => spell(digitsOf(phone), 5, signInTamil))
    .replace(CODE, (code) => spell(code, 3, signInTamil))
    .replace(DATE, (_, day: string, date: string, month: string) => `${DAYS[day]!.ta}, ${MONTHS[month]!.ta} ${ordinalInTamil(Number(date))} தேதி`)
    .replace(/₹\s?(\d[\d,]*\d|\d)/g, (_, amount: string) => `${numberInTamil(Number(amount.replaceAll(",", "")))} ரூபாய்`)
    .replace(/(\d{1,2}):(\d{2})\s?(am|pm)/gi, (_, hour: string, minute: string, half: string) => (
      `${partOfDay(Number(hour) % 12 + (half.toLowerCase() === "pm" ? 12 : 0))} ${clockInTamil(Number(hour), Number(minute))}`))
    .replace(SEAT, (_, row?: string, seat?: string, line?: string, place?: string) => (
      row ? `${LETTERS[row]} ${numberInTamil(Number(seat))}` : `${numberInTamil(Number(line))} ${LETTERS[place!]}`))
    .replace(/(?<![\w.])1(?= [\u0B80-\u0BFF])/g, "ஒரு")
    .replace(/(?<![\w.:])\d{1,5}(?![\w:]|\.\d)/g, (number) => numberInTamil(Number(number)))
    // "₹790-ல" on screen is one word when spoken.
    .replace(/-(?=[\u0B80-\u0BFF])/g, "");
}

function partOfDay(hour: number): string {
  if (hour < 4 || hour >= 19) return "ராத்திரி";
  if (hour < 6) return "அதிகாலை";
  return hour < 12 ? "காலையில" : hour < 16 ? "மதியம்" : "சாயங்காலம்";
}

const CONSONANTS: Record<string, string> = {
  க: "k", ங: "ng", ச: "s", ஞ: "nj", ட: "d", ண: "n", த: "th", ந: "n", ப: "p", ம: "m", ய: "y", ர: "r", ல: "l", வ: "v", ழ: "zh", ள: "l", ற: "r", ன: "n",
  ஜ: "j", ஷ: "sh", ஸ: "s", ஹ: "h",
};
const VOWELS: Record<string, string> = { அ: "a", ஆ: "aa", இ: "i", ஈ: "ee", உ: "u", ஊ: "oo", எ: "e", ஏ: "e", ஐ: "ai", ஒ: "o", ஓ: "o", ஔ: "au", ஃ: "f" };
const SIGNS: Record<string, string> = { "ா": "aa", "ி": "i", "ீ": "ee", "ு": "u", "ூ": "oo", "ெ": "e", "ே": "e", "ை": "ai", "ொ": "o", "ோ": "o", "ௌ": "au", "்": "" };

/** A simple English spelling of a Tamil word, good enough for an English voice. */
export function romanise(word: string): string {
  const letters = [...word.normalize("NFC")];
  const sounds = letters.map((letter, i) => {
    const consonant = CONSONANTS[letter];
    if (!consonant) return VOWELS[letter] ?? SIGNS[letter] ?? "";
    return SIGNS[letters[i + 1] ?? ""] === undefined ? `${consonant}a` : consonant;
  });
  const text = sounds.join("");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const SPOKEN_DIGIT = `(?:\\d|${TAMIL_DIGITS.join("|")})`;
const SPOKEN_PHONE = new RegExp(`${SPOKEN_DIGIT}(?:[ ,]+${SPOKEN_DIGIT}){7,}`, "g");

/** Used before text leaves for an online voice: only the last four digits of a phone number are said. */
export function hideSpokenPhone(text: string, language: SpeechLanguage): string {
  return text.replace(/\+?\d{8,}/g, (digits) => [...digits].join(" ")).replace(SPOKEN_PHONE, (digits) => {
    const last = digits.split(/[ ,]+/).slice(-4).join(" ");
    return language === "ta-IN" ? `${last} அப்படின்னு முடியுற` : `ending in ${last}`;
  });
}
