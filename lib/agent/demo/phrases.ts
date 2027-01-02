import { formatInr } from "@/lib/domain/money";
import type { BusReason } from "@/lib/domain/recommend";
import { seatsLabel } from "@/lib/domain/seats";
import { formatDay, formatRelativeDay, formatTime, type IsoDate } from "@/lib/domain/time";
import type { PassengerField } from "../tools/seats";
import type { Phrase } from "../language";
import { inPlace, toPlace } from "../tamil/names";

/** Everything Demo Mode can say, in the three styles. Facts always come in as values. */
export const ASK = {
  kind: { en: "Do you want a bus, a movie or a bike ride?", tanglish: "Bus venuma, padam venuma, bike venuma?", ta: "பஸ்ஸா, படமா, பைக்கா, எது வேணும்?" },
  from: { en: "Which city are you starting from?", tanglish: "Endha oor la irundhu kelambareenga?", ta: "எந்த ஊர்ல இருந்து கிளம்புறீங்க?" },
  to: { en: "Which city do you want to go to?", tanglish: "Endha oor ku poganum?", ta: "எந்த ஊருக்குப் போகணும்?" },
  date: { en: "For which day?", tanglish: "Endha naal venum?", ta: "எந்த நாளைக்கு வேணும்?" },
  city: { en: "Which city do you want to watch in?", tanglish: "Endha oor la padam paakanum?", ta: "எந்த ஊர்ல படம் பார்க்கணும்?" },
  count: { en: "How many tickets do you need? You can take up to 6.", tanglish: "Ethana ticket venum? 6 varaikkum edukkalaam.", ta: "எத்தனை டிக்கெட் வேணும்? 6 வரைக்கும் எடுக்கலாம்." },
  pickup: { en: "Where should the bike pick you up?", tanglish: "Bike enga varanum?", ta: "பைக் எங்க வரணும்?" },
  whatsapp: {
    en: "Which WhatsApp number should get the PDF ticket? Say all 10 digits, or type it.",
    tanglish: "PDF ticket endha WhatsApp number ku anuppanum? 10 digits um sollunga, illa type pannunga.",
    ta: "PDF டிக்கெட் எந்த வாட்ஸ்அப் நம்பருக்கு அனுப்பணும்? 10 நம்பரையும் சொல்லுங்க, இல்லைன்னா டைப் பண்ணுங்க.",
  },
  drop: { en: "Where do you want to go?", tanglish: "Enga poganum?", ta: "எங்க போகணும்?" },
} satisfies Record<string, Phrase>;

export const SAFE_SECRET: Phrase = {
  en: "Please do not tell me passwords, OTPs or payment details. Login is only on the screen, and payment is a demo.",
  tanglish: "Password, OTP, payment details edhuvum sollaadheenga. Login screen la mattum dhaan, payment demo dhaan.",
  ta: "பாஸ்வேர்ட், ஓடிபி, பேமென்ட் விவரம் எதுவும் சொல்ல வேண்டாம். லாகின் ஸ்க்ரீன்ல மட்டும் தான், பேமென்ட் வெறும் டெமோ தான்.",
};

export const NOT_UNDERSTOOD: Phrase = { en: "Sorry, I didn't get that.", tanglish: "Sorry, puriyala.", ta: "மன்னிச்சிடுங்க, சரியா புரியல." };
export const STARTED_OVER: Phrase = {
  en: "Okay, starting fresh. Nothing is booked.", tanglish: "Seri, pudhusa aarambikkalaam. Edhuvum book aagala.", ta: "சரி, புதுசா ஆரம்பிக்கலாம். இன்னும் எதுவும் புக் ஆகல.",
};

export const NOT_SERVED: Phrase = {
  en: "Sorry, VOYRA does not go there yet. You can choose Chennai, Madurai, Coimbatore, Trichy, Bengaluru or another big city in the south.",
  tanglish: "Sorry, andha oor ku ippo service illa. Chennai, Madurai, Coimbatore, Trichy, Bengaluru maadhiri oor sollalaam.",
  ta: "மன்னிச்சிடுங்க, அந்த ஊருக்கு இப்போ சர்வீஸ் இல்லை. சென்னை, மதுரை, கோயம்புத்தூர், திருச்சி, பெங்களூரு மாதிரி ஊர் சொல்லலாம்.",
};
export const SMALL_TALK: Record<"hello" | "thanks" | "who" | "hearing", Phrase> = {
  hello: { en: "Hello! I am Voyra.", tanglish: "Vanakkam! Naan Voyra.", ta: "வணக்கம்! நான் வாய்ரா." },
  thanks: { en: "You're welcome! Is there anything else?", tanglish: "Paravaaillai! Vera edhaavadhu venuma?", ta: "பரவாயில்லைங்க! வேற ஏதாவது வேணுமா?" },
  who: {
    en: "I am Voyra. I can book bus tickets, movie tickets and bike rides for you.",
    tanglish: "Naan Voyra. Bus ticket, movie ticket, bike ride moonum book panna help pannuven.",
    ta: "நான் வாய்ரா. பஸ் டிக்கெட், சினிமா டிக்கெட், பைக் ரைடு, மூணுமே புக் பண்ண உதவி பண்ணுவேன்.",
  },
  hearing: { en: "Yes, I can hear you.", tanglish: "Nallaa kekkudhu.", ta: "நல்லா கேக்குதுங்க." },
};

export function join(...phrases: Phrase[]): Phrase {
  const all = (style: keyof Phrase) => phrases.map((phrase) => phrase[style]).filter(Boolean).join(" ");
  return { en: all("en"), tanglish: all("tanglish"), ta: all("ta") };
}

/** The same words in every style, for names, times and dates. */
export const plain = (text: string): Phrase => ({ en: text, tanglish: text, ta: text });

const DAY_WORDS: Record<string, Phrase> = {
  Today: { en: "today", tanglish: "innaiku", ta: "இன்னைக்கு" }, Tomorrow: { en: "tomorrow", tanglish: "naalaiku", ta: "நாளைக்கு" },
};
export function dayPhrase(date: IsoDate, today: IsoDate): Phrase {
  const label = formatRelativeDay(date, today);
  return DAY_WORDS[label] ?? plain(label);
}

const BUS_REASONS: Record<BusReason, Phrase> = {
  cheapest: { en: "the cheapest", tanglish: "idhu dhaan cheapest", ta: "இதுதான் விலை கம்மி" },
  "top-rated": { en: "the best rated", tanglish: "nalla rating", ta: "நல்ல ரேட்டிங் இருக்கு" },
  fastest: { en: "the fastest", tanglish: "seekiram pogum", ta: "சீக்கிரம் போயிடும்" },
  balanced: { en: "a good mix of price and comfort", tanglish: "price um comfort um nallaa irukku", ta: "விலையும் வசதியும் நல்லா இருக்கு" },
};

export interface SpokenOption { label: string; time: string; fareInr: number; /** Said before the fare when one type of seat was asked for. */ seatType?: "sleeper" | "seater" | undefined }
const SEAT_TYPES = { sleeper: { latin: "sleeper", ta: "ஸ்லீப்பர்" }, seater: { latin: "seat", ta: "சீட்டர்" } };

function listOptions(options: readonly SpokenOption[], why: Phrase): Phrase {
  const line = (o: SpokenOption, style: keyof Phrase) => {
    const fare = formatInr(o.fareInr);
    const type = o.seatType ? `${SEAT_TYPES[o.seatType][style === "ta" ? "ta" : "latin"]} ` : "";
    if (style === "en") return `${o.label} at ${o.time}, ${type}from ${fare}`;
    return `${o.label}, ${o.time}, ${type}${style === "ta" ? `${fare}-ல இருந்து` : `${fare} la irundhu`}`;
  };
  const [best, ...rest] = options;
  if (!best) return plain("");
  const others = (style: keyof Phrase) => rest.map((option) => line(option, style)).join("; ");
  return {
    en: `The best one is ${line(best, "en")}, ${why.en}.${rest.length > 0 ? ` There is also ${others("en")}.` : ""} Shall I take the first one?`,
    tanglish: `Best: ${line(best, "tanglish")}, ${why.tanglish}.${rest.length > 0 ? ` Apram ${others("tanglish")}.` : ""} Mudhal option edukkatuma?`,
    ta: `நல்ல ஆப்ஷன் ${line(best, "ta")}, ${why.ta}.${rest.length > 0 ? ` அடுத்தது ${others("ta")}.` : ""} முதல்ல சொன்னதை எடுக்கட்டுமா?`,
  };
}

export function offerBuses(options: readonly SpokenOption[], why: BusReason): Phrase {
  return listOptions(options, BUS_REASONS[why]);
}
export function offerShows(options: readonly SpokenOption[]): Phrase {
  return listOptions(options, { en: "the earliest with enough seats", tanglish: "seats irukura mudhal show", ta: "தேவையான சீட் இருக்குற முதல் ஷோ" });
}

export function noneLeft(day: Phrase, next: Phrase): Phrase {
  return {
    en: `Nothing is left for ${day.en}. Shall I check ${next.en}?`,
    tanglish: `${day.tanglish} edhuvum illa. ${next.tanglish} paakatuma?`,
    ta: `${day.ta} எதுவும் இல்லைங்க. ${next.ta} பார்க்கட்டுமா?`,
  };
}
export const NOTHING_AT_THAT_TIME: Phrase = {
  en: "Nothing matches that time or type, but these are open.", tanglish: "Andha time illa type la illa, aana idhellaam irukku.", ta: "அந்த நேரத்துல, அந்த மாதிரி இல்லைங்க. ஆனா இதெல்லாம் இருக்கு.",
};
export function noDirectBus(from: string, to: string): Phrase {
  return {
    en: `There is no direct bus from ${from} to ${to} here. Which other city works?`,
    tanglish: `${from} la irundhu ${to} ku direct bus illa. Vera endha oor?`,
    ta: `${inPlace(from)} இருந்து ${toPlace(to)} நேரடி பஸ் இல்லைங்க. வேற எந்த ஊருக்குப் போகணும்?`,
  };
}

export function offerRide(best: { name: string; fareInr: number; waitMin: number; travelMin: number; isCheapest: boolean; isFastest: boolean }): Phrase {
  const fare = formatInr(best.fareInr);
  const why: Phrase = best.isCheapest && best.isFastest
    ? { en: "cheapest and fastest", tanglish: "cheapest um fastest um", ta: "விலையும் கம்மி, சீக்கிரமும் போயிடும்" }
    : best.isCheapest ? { en: "the cheapest", tanglish: "idhu dhaan cheapest", ta: "இதுதான் விலை கம்மி" }
      : best.isFastest ? { en: "the fastest", tanglish: "seekiram pogum", ta: "சீக்கிரம் போயிடும்" }
        : { en: "the best balance of price and time", tanglish: "price um time um balance ah irukku", ta: "விலையும் நேரமும் சரியா இருக்கு" };
  return {
    en: `${best.name} is best now: about ${fare}, ${best.waitMin} min wait and ${best.travelMin} min ride, ${why.en}. This fare is an estimate. Shall I book a demo ride?`,
    tanglish: `Ippo ${best.name} best: sumaar ${fare}, ${best.waitMin} min wait, ${best.travelMin} min ride, ${why.tanglish}. Idhu estimate fare dhaan. Demo ride book pannatuma?`,
    ta: `இப்போ ${best.name} தான் நல்லது. சுமார் ${fare} ஆகும், ${best.waitMin} நிமிஷத்துல வரும், போய்ச் சேர ${best.travelMin} நிமிஷம், ${why.ta}. இது தோராயமான கட்டணம் தான். டெமோ ரைடு புக் பண்ணட்டுமா?`,
  };
}

export function seatsHeld(seatNos: readonly string[], totalInr: number): Phrase {
  const list = seatNos.join(", ");
  const total = formatInr(totalInr);
  return {
    en: `${seatsLabel(seatNos)} held for 5 minutes, ${total} with the fee.`,
    tanglish: `${seatsLabel(seatNos)} 5 nimishathukku hold panniten, fee oda ${total}.`,
    ta: `உங்களுக்காக சீட் ${list} எடுத்து வச்சிருக்கேன், 5 நிமிஷம் வரைக்கும். ஃபீஸோட சேர்த்து ${total}.`,
  };
}

const FIELDS: Record<PassengerField, Phrase> = {
  name: { en: "name", tanglish: "peru", ta: "பேரு" }, age: { en: "age", tanglish: "vayasu", ta: "வயசு" }, gender: { en: "gender", tanglish: "gender", ta: "ஆணா பெண்ணா" },
};
/** One missing detail is asked the way a person would ask it. */
const ONE_FIELD: Record<PassengerField, (who: Phrase) => Phrase> = {
  name: (who) => ({ en: `What is the name of ${who.en}?`, tanglish: `${who.tanglish} oda peru enna?`, ta: `${who.ta} பேரு என்ன?` }),
  age: (who) => ({ en: `How old is ${who.en}?`, tanglish: `${who.tanglish} oda vayasu enna?`, ta: `${who.ta} வயசு என்ன?` }),
  gender: (who) => ({ en: `Is ${who.en} female, male or other? This is the gender for the ticket.`, tanglish: `${who.tanglish} oda gender? Female, male, illa other?`, ta: `${who.ta}, ஆணா, பெண்ணா, இல்ல மற்றவரா?` }),
};
const NTH = ["முதல்", "ரெண்டாவது", "மூணாவது", "நாலாவது", "அஞ்சாவது", "ஆறாவது"];

export function askPassenger(number: number, total: number, name: string, fields: readonly PassengerField[]): Phrase {
  const who: Phrase = name ? plain(name)
    : total === 1 ? { en: "the passenger", tanglish: "Passenger", ta: "பயணி" }
      : { en: `passenger ${number}`, tanglish: `Passenger ${number}`, ta: `${NTH[number - 1] ?? number} பயணி` };
  const [first, ...others] = fields;
  if (first && others.length === 0) return ONE_FIELD[first](who);
  const list = (style: keyof Phrase) => {
    const words = fields.map((field) => FIELDS[field][style]);
    const last = words.pop() ?? "";
    return `${words.join(", ")}${style === "en" ? " and" : ","} ${last}`;
  };
  return {
    en: `Tell me the ${list("en")} of ${who.en}.`,
    tanglish: `${who.tanglish} oda ${list("tanglish")} sollunga.`,
    ta: `${who.ta} ${list("ta")}, சொல்லுங்க.`,
  };
}

export function myBookings(count: number, next: { title: Phrase; startsAt: string } | null): Phrase {
  if (!next) return { en: "You have no upcoming bookings.", tanglish: "Ungaluku varapora booking edhuvum illa.", ta: "உங்களுக்கு இப்போ புக்கிங் எதுவும் இல்லைங்க." };
  const when = `${formatDay(next.startsAt)}, ${formatTime(next.startsAt)}`;
  return {
    en: `You have ${count} ${count === 1 ? "booking" : "bookings"}. The latest is ${next.title.en}, ${when}.`,
    tanglish: `${count} booking irukku. Latest: ${next.title.tanglish}, ${when}.`,
    ta: `உங்களுக்கு ${count} புக்கிங் இருக்கு. கடைசியா பண்ணினது: ${next.title.ta}, ${when}.`,
  };
}
export const STOPS_CHANGED: Phrase = { en: "I have changed the stop.", tanglish: "Stop maathiten.", ta: "ஸ்டாப் மாத்திட்டேன்." };
