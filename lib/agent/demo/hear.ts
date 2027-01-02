import { departureSlot, type DepartureSlot } from "@/lib/domain/bus-filters";
import { RIDE_PROVIDERS, type RideProviderId } from "@/lib/domain/rides";
import type { SeatArea } from "@/lib/domain/recommend";
import { addDays, istDateOf, istInstant, type IsoDate } from "@/lib/domain/time";
import type { BookingKind, City, Movie, Place } from "@/lib/domain/types";
import type { PassengerDraft } from "@/lib/store/booking-state";
import { readAnswer } from "../confirmation";
import { findMentions, findMovie, simplify, toRoute } from "../names";
import { withDigits } from "../tamil/numbers";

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
  /** A place named without "from" or "to". */
  place: string | null;
  /** A destination that VOYRA does not know, such as Delhi. */
  isElsewhere: boolean;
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
  smallTalk: SmallTalk | null;
}
export type SmallTalk = "hello" | "thanks" | "who" | "hearing";

/** Spoken numbers, in English letters and Tamil script. */
const NUMBERS: [RegExp, number][] = [
  [/^(1|one|onnu|onu|oru|ஒண்ணு|ஒன்று|ஒன்னு|ஒரு|ஒன்)$/, 1],
  [/^(2|two|rendu|randu|irandu|ரெண்டு|இரண்டு|ரண்டு|டூ)$/, 2],
  [/^(3|three|moonu|munu|moondru|மூணு|மூன்று|மூனு|த்ரீ)$/, 3],
  [/^(4|four|naalu|nalu|naangu|நாலு|நான்கு|ஃபோர்)$/, 4],
  [/^(5|five|anju|ainthu|anji|அஞ்சு|ஐந்து|ஃபைவ்)$/, 5],
  [/^(6|six|aaru|aru|ஆறு|சிக்ஸ்)$/, 6],
];
const numberOf = (word: string) => NUMBERS.find(([pattern]) => pattern.test(word))?.[1] ?? null;

const TICKET_WORD = /^(tickets?|tiket|seats?|berths?|per|peru|perukku|people|persons?|passengers?|adults?|டிக்கெட்|டிக்கட்|டிக்கேட்|சீட்|பேர்|பேரு|நபர்|பெர்த்|இருக்கை)/;
const BERTH_WORD = /^(sleepers?|seaters?|ஸ்லீப்பர்|சீட்டர்)$/;
const BETWEEN = /^(sleepers?|seaters?|ac|non|bus|movie|film|lower|upper|window|ஸ்லீப்பர்|சீட்டர்|ஏசி|பஸ்|படம்|சினிமா|லோயர்|அப்பர்|விண்டோ|ஜன்னல்)$/;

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
  return words.some((word) => /^(ஒருத்தர்|ஒருத்தருக்கு|ஒருத்தன்|oruthar|orutharukku)$/.test(word)) || /எனக்கு மட்டும்|enakku mattum|just me|only me/.test(words.join(" ")) ? 1 : null;
}

const WEEKDAYS = [
  /^(sunday|sun|nyayiru|nyaayiru|gnayiru|ஞாயிறு|ஞாயிற்று|ஞாயித்து|சண்டே)/, /^(monday|mon|thingal|thingalkizhamai|திங்கள்|திங்கட்|மண்டே)/,
  /^(tuesday|tue|sevvai|sevvaai|செவ்வாய்|ட்யூஸ்டே)/, /^(wednesday|wed|budhan|puthan|புதன்|வெட்னஸ்டே)/, /^(thursday|thu|viyazhan|viyaazhan|வியாழன்|வியாழ|தர்ஸ்டே)/,
  /^(friday|fri|velli|வெள்ளி|ஃப்ரைடே|பிரைடே)/, /^(saturday|sat|sani|சனி|சாட்டர்டே)/,
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const TAMIL_MONTHS: [RegExp, string][] = [
  [/^ஜனவரி/, "jan"], [/^(பிப்ரவரி|ஃபிப்ரவரி|பிப்)/, "feb"], [/^மார்ச்/, "mar"], [/^ஏப்ரல்/, "apr"], [/^மே$/, "may"], [/^ஜூன்/, "jun"], [/^ஜூலை/, "jul"], [/^ஆகஸ்/, "aug"],
  [/^செப்டம்பர்/, "sep"], [/^அக்டோபர்/, "oct"], [/^நவம்பர்/, "nov"], [/^டிசம்பர்/, "dec"],
];

/** The next date with this day number, and month if one was said. */
function dateFromNumber(day: number, month: number | null, today: IsoDate): IsoDate | null {
  for (let i = 0; i < 366; i++) {
    const date = addDays(today, i);
    if (Number(date.slice(8)) === day && (month === null || Number(date.slice(5, 7)) === month)) return date;
  }
  return null;
}

function hearDate(sentence: string, today: IsoDate): IsoDate | null {
  const words = sentence.split(" ").map((word) => TAMIL_MONTHS.find(([pattern]) => pattern.test(word))?.[1] ?? word);
  const text = words.join(" ");
  if (/day after tomorrow|na+l+a+n+(ai|a)?k*u|நாளா?ன்?ன[ைி]|நாளை(க்கு)? ?(மறு|அடுத்த) ?நாள்|நாளை(க்கு)? ?கழி/.test(text)) return addDays(today, 2);
  if (words.some((w) => /^(tomorrow|tmrw|tmw|na+l+ai?k*u|na+lai|nalai|நாளை.*|நாளக்கு.*|டுமாரோ)$/.test(w))) return addDays(today, 1);
  if (words.some((w) => /^(today|tonight|inn?ai?k+u|in(n)?i?k+i?u?|indru|இன்னைக்.*|இன்னிக்.*|இன்னக்.*|இன்று.*|டுடே)$/.test(w))) return today;

  const iso = /\b(\d{4}) (\d{2}) (\d{2})\b/.exec(text);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const monthPattern = `(${MONTHS.join("|")})[a-z]*`;
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?: ?(?:st|nd|rd|th))?(?: of)? ${monthPattern}\\b`).exec(text);
  const monthFirst = new RegExp(`\\b${monthPattern} (\\d{1,2})(?:st|nd|rd|th)?\\b`).exec(text);
  if (dayFirst) return dateFromNumber(Number(dayFirst[1]), MONTHS.indexOf(dayFirst[2]!) + 1, today);
  if (monthFirst) return dateFromNumber(Number(monthFirst[2]), MONTHS.indexOf(monthFirst[1]!) + 1, today);
  // "3rd" alone is a date only from 4 up, because "1st one" usually means an option.
  const numbered = /\b(\d{1,2}) ?(?:st|nd|rd|th|aam|am|ஆம்|ம்)? ?(?:thedhi|thethi|தேதி)|\b(\d{1,2})(?:th)\b/.exec(text);
  if (numbered) return dateFromNumber(Number(numbered[1] ?? numbered[2]), null, today);

  const weekday = WEEKDAYS.findIndex((pattern) => words.some((word) => pattern.test(word) && !/^(sunny|monu|money|satt)/.test(word)));
  if (weekday === -1) return null;
  const todayIndex = new Date(`${today}T00:00:00Z`).getUTCDay();
  const ahead = (weekday - todayIndex + 7) % 7;
  return addDays(today, ahead === 0 && /\b(next|adutha)\b|அடுத்த வார/.test(text) ? 7 : ahead);
}

const OTHER_DAY_WORDS = /\d|\b(next|week|weekend|month|now|soon|earliest|holiday|pongal|diwali|adutha|vaaram|maasam|ippo)|அடுத்த|வார|மாச|விடுமுறை|லீவு|பொங்கல்|தீபாவளி|இப்போ|சீக்கிர/;
/** True when a day may have been named, also in words that only the AI can work out, such as "on Pongal". */
export function saysDay(message: string, now: Date): boolean {
  const text = simplify(message);
  return hearDate(text, istDateOf(now)) !== null || OTHER_DAY_WORDS.test(text);
}

function hearSlot(text: string): DepartureSlot | null {
  if (/\b(tonight|night|nite|raathiri|rathiri|iravu|nightla)|இரவு|ராத்திரி|நைட்/.test(text)) return "night";
  if (/\b(evening|maalai|malai|saa?yangaalam|saa?yandhiram|eve)|மாலை|சாயங்கால|சாயந்த|ஈவினிங்|ஈவ்னிங்/.test(text)) return "evening";
  if (/\b(afternoon|noon|madhiyam|mathiyam)|மதிய|மத்தியான|ஆஃப்டர்நூன்/.test(text)) return "afternoon";
  return /\b(morning|kaalai|kaalaila|kalaila)|காலை|காலங்கா|கார்த்தால|மார்னிங்/.test(text) ? "morning" : null;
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
  [/\b(first|1st|mudhal|muthal|mudhala|onnavadhu)\b|முதல்|முதலாவது|ஒண்ணாவது|ஃபர்ஸ்ட்/, 0],
  [/\b(second|2nd|rendaa?vadhu|rendavathu|irandaavadhu)\b|ரெண்டாவது|இரண்டாவது|செகண்ட்/, 1],
  [/\b(third|3rd|moonaa?vadhu|moonavathu)\b|மூணாவது|மூன்றாவது|தேர்ட்/, 2],
  [/\b(last one|last option|kadaisi onnu|kadaisi option)\b|கடைசி (ஒண்ணு|ஒன்னு|ஒன்று|ஆப்ஷன்|ஷோ)/, -1],
];

function hearOption(text: string): number | null {
  const named = /(?:\b(?:option|number|no)|ஆப்ஷன்|நம்பர்) ([1-3])\b/.exec(text);
  return named ? Number(named[1]) - 1 : ORDINALS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

function hearArea(text: string): SeatArea | null {
  const areas: [RegExp, SeatArea][] = [
    [/\b(middle|centre|center|nadu|naduvula|nadula)\b|நடு|மிடில்|சென்டர்/, "middle"],
    [/\b(front|munnadi|munnaadi)\b|முன்னாடி|முன் வரிசை/, "front"],
    [/\b(back row|back side|back seats?|last row|pinnadi|pinnaadi)\b|பின்னாடி|பின் வரிசை|பின் சீட்|கடைசி வரிசை/, "back"],
    [/\b(window|jannal)\b|ஜன்னல்|ஜன்னலோர|விண்டோ/, "window"],
    [/\b(lower|keela|keezha|keezh)\b|கீழ்|கீழ |லோயர்/, "lower"],
    [/\b(upper|mela|mel berth)\b|மேல்|மேல |அப்பர்/, "upper"],
  ];
  return areas.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/** "கோவை போகணும்": a single place with these words is where the traveller wants to go. */
const GOING = /\b(poganum|poganu|pogalaam|poren|porom|going to|go to|travel to|reach)\b|போக(ணும்|ணு|னும்|லாம்|வேண்டும்| வேண்டும்)|போ(ணும்|றேன்|றோம்)/;

/** "டெல்லிக்கு" has the ending for a destination, as do everyday words such as "எனக்கு", which are left out. */
const SOMEWHERE = /(?:^|\s)(?!\S*(?:னக்கு|மக்கு|ளுக்கு|ருக்கு|[னன]்?ன[ைி]க்கு|நாளைக்கு|மணிக்கு|மைக்கு|தேதிக்கு|துக்கு|ட்டுக்கு|காலைக்கு|மாலைக்கு)(?:\s|$))[\p{L}\p{M}]{3,}க்கு(?=\s|$)|\b(?:going to|go to|travel to|bus to) (?!the |a |book|watch|see|my )[a-z]{3,}/u;

const RIDE_APPS: [RegExp, RideProviderId][] = [
  [/rapido|ராபிடோ|ரேபிடோ|ரேப்பிடோ/, RIDE_PROVIDERS[0]], [/\buber\b|ஊபர்|உபர்|ஊபேர்/, RIDE_PROVIDERS[1]],
  [/\bola\b|ஓலா/, RIDE_PROVIDERS[2]], [/namma yatri|nammayatri|நம்ம யாத்ரி/, RIDE_PROVIDERS[3]],
];

function hearKind(text: string, movie: Movie | null, cities: number, places: number, hasDirection: boolean): BookingKind | null {
  if (/\b(bike|bikes|ride|scooter|two wheeler)\b|பைக்|ரைடு|டூ வீலர்|ஸ்கூட்டர்/.test(text) || RIDE_APPS.some(([pattern]) => pattern.test(text))) return "ride";
  if (movie || /\b(movie|movies|padam|padathukku|film|films|cinema|theatre|theater)\b|படம்|படத்|சினிமா|மூவி|பிலிம்|தியேட்டர்/.test(text)) return "movie";
  if (/\b(bus|buses|sleeper|seater)\b|பஸ்|பேருந்து|ஸ்லீப்பர்/.test(text) || cities >= 2 || (cities === 1 && hasDirection)) return "bus";
  return places >= 2 || (places === 1 && hasDirection) ? "ride" : null;
}

const SECRET = /\b(password|passcode|otp|cvv|upi|pin number|upi pin|card number|credit card|debit card|bank account)\b|பாஸ்வேர்|ஓடிபி|ஓ டி பி|கார்டு நம்பர்|யூபிஐ|சிவிவி/;
export const mentionsSecret = (message: string): boolean => SECRET.test(simplify(message));
const CANCEL = /\b(cancel|cancell?ation|raddhu)\b|கேன்சல்|கான்சல்|ரத்து/;
const SMALL_TALK: [RegExp, SmallTalk][] = [
  [/கேக்குதா|கேட்குதா|\b(can you hear me|kekkudha|ketkudha)\b/, "hearing"],
  [/நன்றி|தேங்க்|\b(thanks|thank you|nandri)\b/, "thanks"],
  [/(உங்க|உன்|உங்கள்) (பேர்|பேரு|பெயர்)|நீங்க யார்|நீ யார்|என்ன (பண்ணுவீங்க|செய்வீங்க)|\b(who are you|your name|what can you do|unga peru|neenga yaar)\b/, "who"],
  [/வணக்கம்|ஹலோ|ஹாய்|\b(hello|hi|hey|vanakkam|good (morning|evening|afternoon))\b/, "hello"],
];

const REFUSED = [
  // "ஊபர் வேண்டாம்", "uber venda", "not uber": the refused word must not be taken as the wish.
  /([\p{L}\p{M}\d]+)\s+(?:(?:சீட்|பெர்த்|பஸ்|படம்|seat|berth|bus|padam)\s+)?(?:வேண்டாம்|வேண்டாங்க|வேணாம்|வேணாங்க|vendaam|vendam|venaam|venam|venda)(?=\s|$)/gu,
  /(?<=^|\s)(?:not|without)\s+(?:a |an |the )?([a-z]+)(?=\s|$)/gu,
];
const withoutRefused = (text: string) => REFUSED.reduce((left, pattern) => left.replace(pattern, " "), text).replace(/\s+/g, " ").trim();
const AC_WORD = /(?<![\p{L}\p{M}])(ac|a c|aircon|ஏசி|ஏ சி)(?![\p{L}\p{M}])/u;

export function hear(original: string, { cities, places, movies }: Catalogue, now: Date): Heard {
  const everything = simplify(original);
  // Full stops and colons matter for times, so a sentence without a refusal is used as it was said.
  const wanted = withoutRefused(everything);
  const message = withDigits(wanted === everything ? original : wanted);
  const text = simplify(message);
  const words = text.split(" ");
  const cityMentions = findMentions(cities, message);
  const placeMentions = findMentions(places, message);
  const route = toRoute(cityMentions);
  const movie = findMovie(movies, message);
  const slot = hearSlot(text);
  const time = hearTime(message, slot);
  const isGoing = GOING.test(text);
  const hasDirection = isGoing || route.from !== null || route.to !== null || placeMentions.some((mention) => mention.direction !== null);
  const isElsewhere = route.to === null && placeMentions.length === 0 && SOMEWHERE.test(text);
  const kind = hearKind(text, movie, cityMentions.length, placeMentions.length, hasDirection) ?? (isGoing && isElsewhere ? "bus" : null);
  const cityToReach = isGoing && !route.from && !route.to ? route.loose : null;

  // The same place name can exist in two cities, so both ends must come from one city.
  const pickupText = toRoute(placeMentions);
  const cityId = pickupText.from?.cityId;
  const near = pickupText.from && pickupText.to && pickupText.to.cityId !== cityId
    ? toRoute(findMentions(places.filter((place) => place.cityId === pickupText.to?.cityId), message)) : pickupText;
  const sameCity = near.from && near.to && near.from.cityId !== near.to.cityId
    ? toRoute(findMentions(places.filter((place) => place.cityId === cityId), message)) : near;

  return {
    text, kind, slot, time,
    from: route.from?.id ?? null, to: (route.to ?? cityToReach)?.id ?? null, city: (route.loose ?? route.from ?? route.to)?.id ?? null,
    pickup: sameCity.from?.id ?? null, drop: (sameCity.to ?? (isGoing && !sameCity.from ? sameCity.loose : null))?.id ?? null,
    isElsewhere,
    place: (isGoing || sameCity.from || sameCity.to ? null : sameCity.loose)?.id ?? null,
    movieId: movie?.id ?? null,
    date: hearDate(text, istDateOf(now)),
    seatType: /\b(sleepers?|berths?)\b|ஸ்லீப்பர்/.test(text) ? "sleeper" : /\b(seaters?|semi sleeper)\b|சீட்டர்/.test(text) ? "seater" : null,
    isAc: /\bnon ?ac\b|நான் ?ஏசி/.test(text) || (AC_WORD.test(everything) && !AC_WORD.test(text)) ? false : AC_WORD.test(text) ? true : null,
    isCheapest: /\b(cheap|cheaper|cheapest|low price|lowest|kammi|kammiya|budget)\b|கம்மி|சீப்|குறைந்த|குறைவா|விலை குறை/.test(text),
    count: hearCount(words),
    bareNumber: words.length <= 2 ? numberOf(words[0] ?? "") : null,
    area: hearArea(text),
    seatNos: [...text.toUpperCase().matchAll(/(?<![A-Z\d])([A-J]\d{1,2}|[LU]\d{1,2}|\d{1,2}[A-E])(?![A-Z\d])/g)].map((match) => match[1]!).slice(0, 6),
    optionIndex: hearOption(text),
    rideApp: RIDE_APPS.find(([pattern]) => pattern.test(text))?.[1] ?? null,
    bookingCode: /\bvyr ?[a-z0-9]{6}\b/.exec(text)?.[0].replace(" ", "").toUpperCase() ?? null,
    isYes: readAnswer(original, "book") === "yes",
    wantsToCancel: CANCEL.test(text),
    wantsBookings: /\b(my|en|ennoda) (bookings?|tickets?)\b|(என்|என்னோட|என்னுடைய) (டிக்கெட்|புக்கிங்)|(டிக்கெட்|புக்கிங்)[\p{L}\p{M}]* (காட்டு|காமி|பார்க்க|பாக்க)/u.test(text),
    wantsFreshStart: /\b(start over|restart|new booking|pudhusa|puthusa)\b|புதுசா|முதல்ல(யே)? ?இருந்து|முதலில் இருந்து|முதல்லேருந்து/.test(text),
    mentionsSecret: SECRET.test(text),
    smallTalk: SMALL_TALK.find(([pattern]) => pattern.test(text))?.[1] ?? null,
  };
}

/** True when a start time falls on the heard clock time, within 20 minutes. */
export function isNearTime(startsAt: string, minutes: number): boolean {
  const midnight = istInstant(istDateOf(new Date(startsAt)), 0).getTime();
  return Math.abs((Date.parse(startsAt) - midnight) / 60_000 - minutes) <= 20;
}

export const slotOfTime = (minutes: number): DepartureSlot => departureSlot(istInstant("2027-01-01", minutes).toISOString());

const FEMALE = /^(female|f|woman|women|lady|girl|ponnu|pen|amma|பெண்|பெண்ணு|பொண்ணு|பொம்பள|பொம்பளை|லேடி|லேடீஸ்|ஃபீமேல்|பீமேல்|ஃபிமேல்|அம்மா|அக்கா|தங்கச்சி|தங்கை|மனைவி|பாட்டி)$/;
const MALE = /^(male|m|man|men|boy|gent|paiyan|payyan|aan|ஆண்|ஆணு|ஆம்பள|ஆம்பளை|பையன்|ஜென்ட்|ஜென்ட்ஸ்|மேல்|மேலு|அப்பா|தம்பி|கணவர்|தாத்தா)$/;
const OTHER = /^(other|others|transgender|மற்றவர்|மற்றவங்க|அதர்|திருநங்கை)$/;
const SEPARATOR = /^(and|apram|appuram|aprom|also|next|மற்றும்|அப்புறம்|அப்பறம்|அடுத்தது|அடுத்தவர்|அடுத்தவங்க|அடுத்த|இன்னொருத்தர்|இன்னொருத்தங்க|ரெண்டாவது|இரண்டாவது|மூணாவது|மூன்றாவது|நாலாவது)$/;
const NOT_A_NAME = new Set((
  "name names is are my his her their en peru per perla age aged vayasu vayathu years year old gender passenger passengers number the a he she i am im "
  + "whatsapp mobile phone digits "
  + "avanga avan ava avaru enna oda ku iruku first second one two three it its yes ok okay seri "
  + "வாட்ஸ்அப் நம்பர் எண் பெயர் பெயரு பேர் பேரு நேம் வயசு வயது ஏஜ் ஜெண்டர் பாலினம் என் என்னோட எங்க அவர் அவரு அவருக்கு அவங்களுக்கு எனக்கு அவரோட அவங்க அவங்களோட இவர் இவரு இவங்க "
  + "பயணி பயணியோட பேசஞ்சர் ஒரு ஒருத்தர் முதல் முதல்ல ஆகுது இருக்கு தான் வந்து அது ஆமா ஆமாம் சரி சரிங்க ஓகே இல்ல இல்லை நான் ங்க ஆளு சொல்றேன் எழுதிக்கோங்க"
).split(" "));

const TAMIL_SCRIPT = /[\u0B80-\u0BFF]/;

const nobody = (): PassengerDraft => ({ name: "", age: "", gender: "" });

/** Reads travellers from "Priya 24 female, Arun 26 male" or one detail at a time. */
export function hearPassengers(message: string): PassengerDraft[] {
  const tokens = withDigits(message).replace(/[,;.&/\n]+/g, " , ").split(/\s+/).filter(Boolean);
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
    if (!word || NOT_A_NAME.has(word) || (TAMIL_SCRIPT.test(word) && numberOf(word) !== null)) continue;
    const gender = FEMALE.test(word) ? "female" : MALE.test(word) ? "male" : OTHER.test(word) ? "other" : null;
    if (/^\d{1,3}$/.test(word)) {
      if (person.age) finish();
      person.age = word;
    } else if (gender) {
      // "அம்மா லட்சுமி 52 பெண்" says the same thing twice about one person.
      if (person.gender && (isNewPart || person.gender !== gender)) finish();
      person.gender = gender;
    } else if (!/\d/.test(word)) {
      // A name after someone's age or gender, or after "and", starts the next person.
      if ((person.name || isNewPart) && (person.age || person.gender || isNewPart)) finish();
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
