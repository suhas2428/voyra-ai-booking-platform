import { departureSlot, type DepartureSlot } from "@/lib/domain/bus-filters";
import { RIDE_PROVIDERS, type RideProviderId } from "@/lib/domain/rides";
import type { SeatArea } from "@/lib/domain/recommend";
import { addDays, istDateOf, istInstant, type IsoDate } from "@/lib/domain/time";
import type { BookingKind, City, Movie, Place } from "@/lib/domain/types";
import type { PassengerDraft } from "@/lib/store/booking-state";
import { readAnswer } from "../confirmation";
import { findMentions, findMovie, simplify, toRoute } from "../names";

/**
 * Demo Mode's ears: fixed rules that pull booking details out of English,
 * Tanglish and Tamil sentences. Gemini does this job in live mode.
 */
export interface Catalogue { cities: City[]; places: Place[]; movies: Movie[] }

export interface Heard {
  text: string;
  kind: BookingKind | null;
  from: string | null;
  to: string | null;
  /** A city named without "from" or "to". */
  city: string | null;
  pickup: string | null;
  drop: string | null;
  movieId: string | null;
  date: IsoDate | null;
  slot: DepartureSlot | null;
  /** Minutes after midnight, when a clock time was said. */
  time: number | null;
  seatType: "sleeper" | "seater" | null;
  isAc: boolean | null;
  isCheapest: boolean;
  count: number | null;
  /** The message is only a number, such as "rendu". */
  bareNumber: number | null;
  area: SeatArea | null;
  seatNos: string[];
  /** 0 is the first option; -1 is the last one. */
  optionIndex: number | null;
  rideApp: RideProviderId | null;
  bookingCode: string | null;
  isYes: boolean;
  wantsToCancel: boolean;
  wantsBookings: boolean;
  wantsFreshStart: boolean;
  mentionsSecret: boolean;
}

/** Spoken numbers, in English letters and Tamil script. */
const NUMBERS: [RegExp, number][] = [
  [/^(1|one|onnu|onu|oru|ஒண்ணு|ஒன்று|ஒன்னு|ஒரு)$/, 1],
  [/^(2|two|rendu|randu|irandu|ரெண்டு|இரண்டு|ரண்டு)$/, 2],
  [/^(3|three|moonu|munu|moondru|மூணு|மூன்று|மூனு)$/, 3],
  [/^(4|four|naalu|nalu|naangu|நாலு|நான்கு)$/, 4],
  [/^(5|five|anju|ainthu|anji|அஞ்சு|ஐந்து)$/, 5],
  [/^(6|six|aaru|aru|ஆறு)$/, 6],
];
const numberOf = (word: string) => NUMBERS.find(([pattern]) => pattern.test(word))?.[1] ?? null;

const TICKET_WORD = /^(tickets?|tiket|seats?|berths?|per|peru|perukku|people|persons?|passengers?|adults?|டிக்கெட்|டிக்கெட்டு|சீட்|சீட்டு|பேர்|பேரு|பேருக்கு|இருக்கை)/;
const BERTH_WORD = /^(sleepers?|seaters?|ஸ்லீப்பர்|சீட்டர்)$/;
const BETWEEN = /^(sleepers?|seaters?|ac|non|bus|movie|film|lower|upper|window|ஸ்லீப்பர்|சீட்டர்|ஏசி)$/;

function hearCount(words: string[]): number | null {
  for (const [i, word] of words.entries()) {
    const count = numberOf(word);
    if (count === null) continue;
    let next = i + 1;
    while (BETWEEN.test(words[next] ?? "")) next++;
    if (TICKET_WORD.test(words[next] ?? "")) return count;
    // "Two sleepers" is a count, but "a sleeper bus" ("oru sleeper bus") is not.
    if (next > i + 1 && BERTH_WORD.test(words[next - 1] ?? "")) return count;
    if (words[i - 1] === "for" && next === words.length) return count;
  }
  return null;
}

const WEEKDAYS = [
  /^(sunday|sun|nyayiru|nyaayiru|gnayiru|ஞாயிறு|ஞாயிற்று)/, /^(monday|mon|thingal|thingalkizhamai|திங்கள்|திங்கட்)/,
  /^(tuesday|tue|sevvai|sevvaai|செவ்வாய்)/, /^(wednesday|wed|budhan|puthan|புதன்)/, /^(thursday|thu|viyazhan|viyaazhan|வியாழன்|வியாழ)/,
  /^(friday|fri|velli|வெள்ளி)/, /^(saturday|sat|sani|சனி)/,
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The next date with this day number, and month if one was said. */
function dateFromNumber(day: number, month: number | null, today: IsoDate): IsoDate | null {
  for (let i = 0; i < 366; i++) {
    const date = addDays(today, i);
    if (Number(date.slice(8)) === day && (month === null || Number(date.slice(5, 7)) === month)) return date;
  }
  return null;
}

function hearDate(text: string, today: IsoDate): IsoDate | null {
  const words = text.split(" ");
  if (/day after tomorrow|na+l+a+n+(ai|a)?k*u|நாளன்னைக்கு|நாளான்னைக்கு|நாளை மறுநாள்|நாளைக்கு மறுநாள்/.test(text)) return addDays(today, 2);
  if (words.some((w) => /^(tomorrow|tmrw|tmw|na+l+ai?k*u|na+lai|nalai|நாளை.*|நாளைக்கு.*)$/.test(w))) return addDays(today, 1);
  if (words.some((w) => /^(today|tonight|inn?ai?k+u|in(n)?i?k+i?u?|indru|இன்னைக்கு.*|இன்னிக்கு.*|இன்று.*)$/.test(w))) return today;

  const iso = /\b(\d{4}) (\d{2}) (\d{2})\b/.exec(text);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const monthPattern = `(${MONTHS.join("|")})[a-z]*`;
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?: ?(?:st|nd|rd|th))?(?: of)? ${monthPattern}\\b`).exec(text);
  const monthFirst = new RegExp(`\\b${monthPattern} (\\d{1,2})(?:st|nd|rd|th)?\\b`).exec(text);
  if (dayFirst) return dateFromNumber(Number(dayFirst[1]), MONTHS.indexOf(dayFirst[2]!) + 1, today);
  if (monthFirst) return dateFromNumber(Number(monthFirst[2]), MONTHS.indexOf(monthFirst[1]!) + 1, today);
  // "3rd" alone is a date only from 4 up, because "1st one" usually means an option.
  const numbered = /\b(\d{1,2}) ?(?:st|nd|rd|th|aam|am)? (?:thedhi|thethi|தேதி)|\b(\d{1,2})(?:th)\b|\b(\d{1,2})(?:ஆம்|ம்) தேதி/.exec(text);
  if (numbered) return dateFromNumber(Number(numbered[1] ?? numbered[2] ?? numbered[3]), null, today);

  const weekday = WEEKDAYS.findIndex((pattern) => words.some((word) => pattern.test(word) && !/^(sunny|monu|money|satt)/.test(word)));
  if (weekday === -1) return null;
  const todayIndex = new Date(`${today}T00:00:00Z`).getUTCDay();
  const ahead = (weekday - todayIndex + 7) % 7;
  return addDays(today, ahead === 0 && /\b(next|adutha)\b|அடுத்த/.test(text) ? 7 : ahead);
}

function hearSlot(text: string): DepartureSlot | null {
  if (/\b(tonight|night|nite|raathiri|rathiri|iravu|nightla)|இரவு|ராத்திரி|நைட்/.test(text)) return "night";
  if (/\b(evening|maalai|malai|saa?yangaalam|saa?yandhiram|eve)|மாலை|சாயங்காலம்|சாயந்திரம்|ஈவினிங்/.test(text)) return "evening";
  if (/\b(afternoon|noon|madhiyam|mathiyam)|மதியம்/.test(text)) return "afternoon";
  return /\b(morning|kaalai|kaalaila|kalaila)|காலை|மார்னிங்/.test(text) ? "morning" : null;
}

/** "9:30 pm", "9 mani". Without am or pm, the part of the day decides. */
function hearTime(raw: string, slot: DepartureSlot | null): number | null {
  const match = /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m|p\.m|mani|manikku|மணி|o'?clock)/i.exec(raw) ?? /\b(\d{1,2}):(\d{2})\b/.exec(raw);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (hour > 23 || minute > 59) return null;
  const half = (match[3] ?? "").toLowerCase();
  if (half.startsWith("p")) return (hour % 12 + 12) * 60 + minute;
  if (half.startsWith("a")) return (hour % 12) * 60 + minute;
  const isLate = slot === "evening" || slot === "night" || slot === "afternoon";
  return (isLate && hour < 12 ? hour + 12 : hour) * 60 + minute;
}

const ORDINALS: [RegExp, number][] = [
  [/\b(first|1st|mudhal|muthal|mudhala|onnavadhu)\b|முதல்|ஒண்ணாவது/, 0],
  [/\b(second|2nd|rendaa?vadhu|rendavathu|irandaavadhu)\b|ரெண்டாவது|இரண்டாவது/, 1],
  [/\b(third|3rd|moonaa?vadhu|moonavathu)\b|மூணாவது|மூன்றாவது/, 2],
  [/\b(last one|last option|kadaisi onnu)\b/, -1],
];

function hearOption(text: string): number | null {
  const named = /\b(?:option|number|no) ([1-3])\b/.exec(text);
  return named ? Number(named[1]) - 1 : ORDINALS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

function hearArea(text: string): SeatArea | null {
  const areas: [RegExp, SeatArea][] = [
    [/\b(middle|centre|center|nadu|naduvula|nadula)\b|நடு|மிடில்/, "middle"],
    [/\b(front|munnadi|munnaadi)\b|முன்னாடி|முன் வரிசை/, "front"],
    [/\b(back row|back side|back seats?|last row|pinnadi|pinnaadi)\b|பின்னாடி|பின் வரிசை/, "back"],
    [/\b(window|jannal)\b|ஜன்னல்|விண்டோ/, "window"],
    [/\b(lower|keela|keezha|keezh)\b|கீழ்|லோயர்/, "lower"],
    [/\b(upper|mela|mel berth)\b|மேல்|அப்பர்/, "upper"],
  ];
  return areas.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

const RIDE_APPS: [RegExp, RideProviderId][] = [
  [/rapido|ராபிடோ|ரேபிடோ/, RIDE_PROVIDERS[0]], [/\buber\b|ஊபர்|உபர்/, RIDE_PROVIDERS[1]],
  [/\bola\b|ஓலா/, RIDE_PROVIDERS[2]], [/namma yatri|nammayatri|நம்ம யாத்ரி/, RIDE_PROVIDERS[3]],
];

function hearKind(text: string, movie: Movie | null, cities: number, places: number): BookingKind | null {
  if (/\b(bike|bikes|ride|scooter|two wheeler)\b|பைக்|ரைடு/.test(text) || RIDE_APPS.some(([pattern]) => pattern.test(text))) return "ride";
  if (movie || /\b(movie|movies|padam|padathukku|film|films|cinema|theatre|theater)\b|படம்|படத்து|சினிமா|மூவி/.test(text)) return "movie";
  if (/\b(bus|buses|sleeper|seater)\b|பஸ்|பேருந்து|ஸ்லீப்பர்/.test(text) || cities >= 2) return "bus";
  return places >= 2 ? "ride" : null;
}

const SECRET = /\b(password|passcode|otp|cvv|upi|pin number|upi pin|card number|credit card|debit card|bank account)\b|பாஸ்வேர்ட்|ஓடிபி|கார்டு நம்பர்/;
export const mentionsSecret = (message: string): boolean => SECRET.test(simplify(message));
const CANCEL = /\b(cancel|cancell?ation|raddhu)\b|கேன்சல்|ரத்து/;

export function hear(message: string, { cities, places, movies }: Catalogue, now: Date): Heard {
  const text = simplify(message);
  const words = text.split(" ");
  const cityMentions = findMentions(cities, message);
  const placeMentions = findMentions(places, message);
  const route = toRoute(cityMentions);
  const movie = findMovie(movies, message);
  const slot = hearSlot(text);
  const time = hearTime(message, slot);
  const kind = hearKind(text, movie, cityMentions.length, placeMentions.length);

  // The same place name can exist in two cities, so both ends must come from one city.
  const pickupText = toRoute(placeMentions);
  const cityId = pickupText.from?.cityId;
  const near = pickupText.from && pickupText.to && pickupText.to.cityId !== cityId
    ? toRoute(findMentions(places.filter((place) => place.cityId === pickupText.to?.cityId), message)) : pickupText;
  const sameCity = near.from && near.to && near.from.cityId !== near.to.cityId
    ? toRoute(findMentions(places.filter((place) => place.cityId === cityId), message)) : near;

  return {
    text, kind, slot, time,
    from: route.from?.id ?? null, to: route.to?.id ?? null, city: (route.loose ?? route.from ?? route.to)?.id ?? null,
    pickup: sameCity.from?.id ?? null, drop: (sameCity.to ?? (sameCity.from ? null : sameCity.loose))?.id ?? null,
    movieId: movie?.id ?? null,
    date: hearDate(text, istDateOf(now)),
    seatType: /\b(sleepers?|berths?)\b|ஸ்லீப்பர்/.test(text) ? "sleeper" : /\b(seaters?|semi sleeper)\b|சீட்டர்/.test(text) ? "seater" : null,
    isAc: /\bnon ?ac\b|நான் ஏசி/.test(text) ? false : /\b(ac|a c|aircon)\b|ஏசி/.test(text) ? true : null,
    isCheapest: /\b(cheap|cheaper|cheapest|low price|lowest|kammi|kammiya|budget)\b|கம்மி|சீப்|குறைந்த/.test(text),
    count: hearCount(words),
    bareNumber: words.length <= 2 ? numberOf(words[0] ?? "") : null,
    area: hearArea(text),
    seatNos: [...text.toUpperCase().matchAll(/(?<![A-Z\d])([A-J]\d{1,2}|[LU]\d{1,2}|\d{1,2}[A-E])(?![A-Z\d])/g)].map((match) => match[1]!).slice(0, 6),
    optionIndex: hearOption(text),
    rideApp: RIDE_APPS.find(([pattern]) => pattern.test(text))?.[1] ?? null,
    bookingCode: /\bvyr ?[a-z0-9]{6}\b/.exec(text)?.[0].replace(" ", "").toUpperCase() ?? null,
    isYes: readAnswer(message, "book") === "yes",
    wantsToCancel: CANCEL.test(text),
    wantsBookings: /\b(my|en|ennoda) (bookings?|tickets?)\b|என் (டிக்கெட்|புக்கிங்)|என்னோட (டிக்கெட்|புக்கிங்)/.test(text),
    wantsFreshStart: /\b(start over|restart|new booking|pudhusa|puthusa)\b|புதுசா|முதல்ல இருந்து/.test(text),
    mentionsSecret: SECRET.test(text),
  };
}

/** True when a start time falls on the heard clock time, within 20 minutes. */
export function isNearTime(startsAt: string, minutes: number): boolean {
  const midnight = istInstant(istDateOf(new Date(startsAt)), 0).getTime();
  return Math.abs((Date.parse(startsAt) - midnight) / 60_000 - minutes) <= 20;
}

export const slotOfTime = (minutes: number): DepartureSlot => departureSlot(istInstant("2027-01-01", minutes).toISOString());

const FEMALE = /^(female|f|woman|women|lady|girl|ponnu|pen|amma|பெண்|பொண்ணு|ஃபீமேல்|பீமேல்)$/;
const MALE = /^(male|m|man|men|boy|gent|paiyan|payyan|aan|ஆண்|பையன்|மேல்|மேலு)$/;
const OTHER = /^(other|others|transgender|மற்றவர்)$/;
const SEPARATOR = /^(and|apram|appuram|aprom|also|next|மற்றும்|அப்புறம்)$/;
const NOT_A_NAME = new Set((
  "name names is are my his her their en peru per perla age aged vayasu vayathu years year old gender passenger passengers number the a he she i am im "
  + "whatsapp mobile phone digits "
  + "avanga avan ava avaru enna oda ku iruku first second one two three it its yes ok okay seri "
  + "வாட்ஸ்அப் நம்பர் எண் பெயர் பேர் பேரு வயசு வயது என் என்னோட"
).split(" "));

const nobody = (): PassengerDraft => ({ name: "", age: "", gender: "" });

/** Reads travellers from "Priya 24 female, Arun 26 male" or one detail at a time. */
export function hearPassengers(message: string): PassengerDraft[] {
  const tokens = message.normalize("NFC").replace(/[,;.&/\n]+/g, " , ").split(/\s+/).filter(Boolean);
  const people: PassengerDraft[] = [];
  let person = nobody();
  let isNewPart = false;
  const finish = () => {
    if (person.name || person.age || person.gender) people.push(person);
    person = nobody();
  };

  for (const token of tokens) {
    const word = token.toLowerCase().replace(/[^\p{L}\p{M}\d]/gu, "");
    if (token === "," || SEPARATOR.test(word)) { isNewPart = true; continue; }
    if (!word || NOT_A_NAME.has(word)) continue;
    const gender = FEMALE.test(word) ? "female" : MALE.test(word) ? "male" : OTHER.test(word) ? "other" : null;
    if (/^\d{1,3}$/.test(word)) {
      if (person.age) finish();
      person.age = word;
    } else if (gender) {
      if (person.gender) finish();
      person.gender = gender;
    } else if (!/\d/.test(word)) {
      // A name after someone's age or gender, or after "and", starts the next person.
      if (person.age || person.gender || (person.name && isNewPart)) finish();
      const clean = token.replace(/[^\p{L}\p{M}'-]/gu, "");
      person.name = `${person.name} ${clean.charAt(0).toUpperCase()}${clean.slice(1)}`.trim();
    }
    isNewPart = false;
  }
  finish();
  return people;
}

/** Adds what was heard to what was known, filling gaps in order. */
export function mergePassengers(known: readonly PassengerDraft[], heard: readonly PassengerDraft[], count: number): PassengerDraft[] {
  const merged = Array.from({ length: count }, (_, i) => ({ ...(known[i] ?? nobody()) }));
  for (const person of heard) {
    const isIncomplete = (p: PassengerDraft) => !p.name || !p.age || !p.gender;
    const target = (person.name && merged.find((p) => p.name.toLowerCase() === person.name.toLowerCase()))
      || merged.find((p) => (person.name ? !p.name : isIncomplete(p)));
    if (!target) continue;
    if (person.name) target.name = person.name;
    if (person.age) target.age = person.age;
    if (person.gender) target.gender = person.gender;
  }
  return merged;
}
