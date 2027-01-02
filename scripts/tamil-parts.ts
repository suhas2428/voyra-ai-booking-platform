import type { BookingSummary } from "@/lib/domain/types";
import { sameWords, SEE_NAME, SEE_SCREEN } from "@/lib/voice/joined";
import * as phrases from "@/lib/agent/demo/phrases";
import { errorPhrase } from "@/lib/agent/error-phrases";
import { FIXED_PHRASES } from "@/lib/agent/fixed-phrases";
import type { Phrase } from "@/lib/agent/language";
import { toSpeech } from "@/lib/agent/pronounce";
import { bookedPhrase, bookingReadBack, cancellationReadBack, cancelledPhrase } from "@/lib/agent/read-back";
import { inPlace, tamilName, toPlace } from "@/lib/agent/tamil/names";
import { numberInTamil, ordinalInTamil } from "@/lib/agent/tamil/numbers";
import { CITIES, OPERATORS } from "./data/cities";
import { MOVIES, THEATRES } from "./data/movies";

/**
 * Every part that Voyra's Tamil sentences are made of, most important first.
 * make-parts.ts records them, and lib/voice/joined.ts joins them.
 */
const range = (from: number, to: number, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const spoken = (text: string) => toSpeech(text, "ta-IN");
const unique = (texts: string[]) => [...new Map(texts.map((text) => [sameWords(text), text])).values()];

const beforeMore = (value: number) => numberInTamil(value + 1).replace(/ [^ ]+$/, "");
const SMALL_NUMBERS = range(0, 19).map(numberInTamil);
const TENS = range(20, 90, 10).flatMap((n) => [numberInTamil(n), beforeMore(n)]);
const HUNDREDS = range(100, 900, 100).flatMap((n) => [numberInTamil(n), beforeMore(n)]);
const THOUSANDS = range(1000, 6000, 1000).flatMap((n) => [numberInTamil(n), beforeMore(n)]);
const MORE_THOUSANDS = range(7000, 10_000, 1000).flatMap((n) => [numberInTamil(n), beforeMore(n)]);

/** "ஒம்பதரை மணி", and the word before "கால் மணி" in "ஒம்பதே கால் மணி". */
const HOURS = range(1, 12).flatMap((hour) => {
  const [half, quarter] = ["30", "15"].map((minute) => spoken(`${hour}:${minute} am`).split(" ").slice(1).join(" "));
  return [half!, quarter!.replace(" கால் மணி", "")];
});
const TIME_WORDS = ["ஒரு", "பதினோரு", "மணி", "நிமிஷம்", "கால் மணி", "முக்கால் மணி", "ராத்திரி", "அதிகாலை", "காலையில", "மதியம்", "சாயங்காலம்"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => spoken(`${day}, 1 Jan`).split(",")[0]!);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((month) => spoken(`Sun, 1 ${month}`).split(" ")[1]!);
const DATES = [...range(1, 20), 30].map((date) => `${ordinalInTamil(date)} தேதி`);
const letters = (signs: string) => [...signs].map((sign) => spoken(`VYR${sign.repeat(6)}`).split(", ").at(-1)!.split(" ").slice(0, -2).join(" "));

const withoutFacts = (...list: Phrase[]) => list.map((phrase) => spoken(phrase.ta));
const ERRORS = [
  "No seat like that is free here", '"x" is not a valid name', "Pickup and drop must be known places", "You have no upcoming booking to cancel", "VOYRA does not serve",
  "Choose a date from today", "Choose two different cities", "Pickup and drop must be different", "pickup time", "That was a lot of messages",
].map((message) => errorPhrase({ code: "INVALID_INPUT", message }))
  .concat((["INVALID_INPUT", "NOT_FOUND", "SEATS_TAKEN", "HOLD_EXPIRED", "UNAVAILABLE", "UNKNOWN", "DEPARTED", "LOGIN_REQUIRED"] as const).map((code) => errorPhrase({ code, message: "" })));

/** Parts with their own melody, which would sound chopped if they were joined from single words. */
const TOGETHER = [
  "ரூபாய்", "ரூபாய்ல இருந்து", "ஒரு தடவை சரிபாருங்க.", "பி டி எஃப் டிக்கெட் வாட்ஸ்அப்ல", "நேரடி பஸ் இல்லைங்க. வேற எந்த ஊருக்குப் போகணும்?", "பயணி பேரு,", "எடுத்து வச்சிருக்கேன், அஞ்சு நிமிஷம் வரைக்கும்", "நிமிஷத்துல வரும்", "பயணி", "வயசு", "ஆணா பெண்ணா, சொல்லுங்க.", "வயசு என்ன?", "ஆணா, பெண்ணா, இல்ல மற்றவரா?",
  "தேவையான சீட் இருக்குற முதல் ஷோ.", "வேற இடம், இல்லைன்னா வேற நேரம் சொல்லுங்க.", "ஏற்கனவே புக் ஆயிடுச்சு. வேற சீட் சொல்லுங்க.",
  "முதல் பயணி", "ரெண்டாவது பயணி", "மூணாவது பயணி", "நாலாவது பயணி",
];

/* One example of every sentence with facts in it. Whatever is not a known part becomes a new part. */
const bus: BookingSummary = {
  kind: "bus", title: "Chennai to Madurai", subtitle: "Nila Travels, AC Sleeper", startsAt: "2027-01-03T18:05:00Z", whatsapp: "+919000000000", totalInr: 822,
  seats: [{ seatNo: "1B", passenger: null }], bookedBy: "", from: { label: "Chennai", detail: "Koyambedu, Gate", time: "" }, to: { label: "Madurai", detail: "", time: "" },
} as unknown as BookingSummary;
const ride = { ...bus, kind: "ride", title: "T Nagar to Guindy", subtitle: "Demo bike ride at Uber rates", seats: [], isFareEstimated: true } as unknown as BookingSummary;
const buses = [{ label: "Nila Travels", time: "9:35 pm", fareInr: 790 }, { label: "Kadal Line Buses", time: "8:00 am", fareInr: 800 }];
const shows = buses.map((option) => ({ ...option, label: "Kadaisi Bus, Marina Talkies" }));
const offer = { name: "Uber", fareInr: 90, waitMin: 4, travelMin: 20, isCheapest: true, isFastest: true };
const [today, tomorrow] = [{ en: "", tanglish: "", ta: "இன்னைக்கு" }, { en: "", tanglish: "", ta: "நாளைக்கு" }];
const BUS_EXAMPLES: Phrase[] = [
  ...(["cheapest", "top-rated", "fastest", "balanced"] as const).map((why) => phrases.offerBuses(buses, why)),
  phrases.offerBuses([{ ...buses[0]!, seatType: "sleeper" }, { ...buses[1]!, seatType: "seater" }], "cheapest"),
  phrases.seatsHeld(["1A", "1B"], 800), phrases.askPassenger(1, 1, "", ["name", "age"]), bookingReadBack(bus), bookedPhrase("VYRAAAAAA"),
  cancellationReadBack(bus, "VYRAAAAAA", 700), cancelledPhrase("VYRAAAAAA", 700), phrases.noneLeft(today, tomorrow), phrases.noDirectBus("Chennai", "Madurai"),
];
const OTHER_EXAMPLES: Phrase[] = [
  phrases.offerShows(shows), phrases.offerRide(offer), phrases.offerRide({ ...offer, isFastest: false }), phrases.offerRide({ ...offer, isCheapest: false }),
  phrases.offerRide({ ...offer, isCheapest: false, isFastest: false }), bookingReadBack(ride),
  phrases.myBookings(2, { title: { en: "", tanglish: "", ta: "கடைசி பஸ்" }, startsAt: bus.startsAt }),
  errorPhrase({ code: "SEATS_TAKEN", message: "Seat 1B is already taken" }), errorPhrase({ code: "INVALID_INPUT", message: "There are not 3 free seats" }),
];

/** The words of each sentence that no known part covers, kept together. */
function leftovers(examples: readonly Phrase[], known: readonly string[]): string[] {
  const keys = new Set(known.map(sameWords));
  const longest = Math.max(...[...keys].map((key) => key.split(" ").length));
  return examples.flatMap((phrase) => (spoken(phrase.ta).match(/[^.?!]+[.?!]*/g) ?? []).flatMap((sentence) => {
    const words = sentence.trim().split(/\s+/);
    const found: string[][] = [[]];
    for (let i = 0; i < words.length;) {
      const size = Array.from({ length: longest }, (_, n) => longest - n).find((n) => i + n <= words.length && keys.has(sameWords(words.slice(i, i + n).join(" "))));
      if (size) found.push([]);
      else if (sameWords(words[i]!)) found.at(-1)!.push(words[i]!);
      i += size ?? 1;
    }
    return found.filter((part) => part.length > 0).map((part) => part.join(" "));
  }));
}

const CITY_PARTS = CITIES.flatMap(({ name }) => [`${inPlace(name)} இருந்து`, toPlace(name)]);
const names = (list: readonly string[]) => list.map(tamilName);
const BUS_TYPES = ["AC Seater / Sleeper", "Non-AC Sleeper", "Non-AC Seater", "AC Sleeper", "AC Seater"];
/** Buses leave from the first stop unless the traveller chooses another one. */
const FIRST_STOPS = CITIES.flatMap((city) => city.stops.slice(0, 1).map(([name]) => name));
const PLACES = CITIES.flatMap((city) => [...city.stops, ...city.places].map(([name]) => name));
const BUS_FACTS = [
  ...TOGETHER, ...CITY_PARTS, ...names(OPERATORS.map(([, name]) => name)), ...names(BUS_TYPES), "இன்னைக்கு", "நாளைக்கு",
  ...SMALL_NUMBERS, ...TENS, ...HUNDREDS, ...THOUSANDS, ...TIME_WORDS, ...HOURS, ...DAYS, ...MONTHS, ...DATES, ...letters("ABCDELU"), ...names(FIRST_STOPS),
];
const OTHER_FACTS = [...names(MOVIES.map((movie) => movie.title)), ...names(THEATRES.map((theatre) => theatre.name)), ...names(["Rapido", "Uber", "Ola", "Namma Yatri"]), ...letters("FGHIJKMNPQRSTVWXYZ"), ...MORE_THOUSANDS];
const WHOLE = withoutFacts(...FIXED_PHRASES);

/** All that a bus booking needs, from the first question to the ticket. */
const BUS_PARTS: readonly string[] = unique([SEE_SCREEN, SEE_NAME, ...leftovers(BUS_EXAMPLES, [...WHOLE, ...BUS_FACTS, ...OTHER_FACTS]), ...BUS_FACTS]);
const SINGLE_PARTS: readonly string[] = unique([
  ...BUS_PARTS, ...leftovers(OTHER_EXAMPLES, [...WHOLE, ...BUS_PARTS, ...OTHER_FACTS, ...names(PLACES)]), ...OTHER_FACTS, ...withoutFacts(...ERRORS, phrases.NOT_SERVED, phrases.STOPS_CHANGED, phrases.NOTHING_AT_THAT_TIME), ...names(PLACES),
]);

/** The same facts in longer pieces. They are not needed, but each join that is saved makes a sentence smoother. */
const CLOCK = range(0, 23).flatMap((hour) => range(0, 55, 5).map((minute) => spoken(`${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`)));
const TRIPS = CITIES.flatMap((from) => CITIES.filter((to) => to !== from).map((to) => `${inPlace(from.name)} இருந்து ${toPlace(to.name)}`));
const AMOUNTS = [...range(1, 99), ...range(100, 1000, 100)].flatMap((n) => [`${numberInTamil(n)} ரூபாய்`, `${numberInTamil(n)} ரூபாய்ல இருந்து`]);
const SEATS = range(1, 12).flatMap((row) => [...[..."ABCDE"].map((letter) => `${row}${letter}`), `L${row}`, `U${row}`]).map((seat) => phrases.seatsHeld([seat], 1).ta).map((text) => spoken(text).split(" எடுத்து")[0]!);

export const ALL_PARTS: readonly string[] = unique([...WHOLE, ...SINGLE_PARTS, ...CLOCK, ...TRIPS, ...AMOUNTS, ...SEATS]);
