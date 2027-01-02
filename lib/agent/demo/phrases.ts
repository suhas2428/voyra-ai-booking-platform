import { formatInr } from "@/lib/domain/money";
import type { BusReason } from "@/lib/domain/recommend";
import { seatsLabel } from "@/lib/domain/seats";
import { formatDay, formatRelativeDay, formatTime, type IsoDate } from "@/lib/domain/time";
import type { PassengerField } from "../tools/seats";
import type { Phrase } from "../language";

/** Everything Demo Mode can say, in the three styles. Facts always come in as values. */
export const ASK = {
  kind: { en: "Do you want a bus, a movie or a bike ride?", tanglish: "Bus venuma, padam venuma, bike venuma?", ta: "பஸ், படம், பைக் - எது வேண்டும்?" },
  from: { en: "Which city are you starting from?", tanglish: "Endha oor la irundhu kelambareenga?", ta: "எந்த ஊரிலிருந்து கிளம்புகிறீர்கள்?" },
  to: { en: "Which city do you want to go to?", tanglish: "Endha oor ku poganum?", ta: "எந்த ஊருக்குப் போக வேண்டும்?" },
  date: { en: "Which day?", tanglish: "Endha naal?", ta: "எந்த நாள்?" },
  city: { en: "Which city do you want to watch in?", tanglish: "Endha oor la padam paakanum?", ta: "எந்த ஊரில் படம் பார்க்க வேண்டும்?" },
  count: { en: "How many tickets, 1 to 6?", tanglish: "Ethana ticket venum, 1 to 6?", ta: "எத்தனை டிக்கெட் வேண்டும், 1 முதல் 6?" },
  pickup: { en: "Where should the bike pick you up?", tanglish: "Bike enga varanum?", ta: "பைக் எங்கே வர வேண்டும்?" },
  whatsapp: {
    en: "Which WhatsApp number should get the PDF ticket? Say all 10 digits, or type it.",
    tanglish: "PDF ticket endha WhatsApp number ku anuppanum? 10 digits um sollunga, illa type pannunga.",
    ta: "PDF டிக்கெட்டை எந்த வாட்ஸ்அப் எண்ணுக்கு அனுப்ப வேண்டும்? 10 இலக்கங்களையும் சொல்லுங்கள் அல்லது டைப் செய்யுங்கள்.",
  },
  drop: { en: "Where do you want to go?", tanglish: "Enga poganum?", ta: "எங்கே போக வேண்டும்?" },
} satisfies Record<string, Phrase>;

export const SAFE_SECRET: Phrase = {
  en: "Please do not tell me passwords, OTPs or payment details. Login is only on the screen, and payment is a demo.",
  tanglish: "Password, OTP, payment details edhuvum sollaadheenga. Login screen la mattum dhaan, payment demo dhaan.",
  ta: "பாஸ்வேர்ட், ஓடிபி, பணம் செலுத்தும் விவரங்களைச் சொல்ல வேண்டாம். லாகின் திரையில் மட்டுமே, பணம் செலுத்துவது டெமோ மட்டுமே.",
};

export const NOT_UNDERSTOOD: Phrase = { en: "Sorry, I did not get that.", tanglish: "Sorry, puriyala.", ta: "மன்னிக்கவும், புரியவில்லை." };
export const STARTED_OVER: Phrase = {
  en: "Okay, starting fresh. Nothing is booked.", tanglish: "Seri, pudhusa aarambikkalaam. Edhuvum book aagala.", ta: "சரி, புதிதாக ஆரம்பிக்கலாம். எதுவும் புக் ஆகவில்லை.",
};

export function join(...phrases: Phrase[]): Phrase {
  const all = (style: keyof Phrase) => phrases.map((phrase) => phrase[style]).filter(Boolean).join(" ");
  return { en: all("en"), tanglish: all("tanglish"), ta: all("ta") };
}

/** The same words in every style, for names, times and error messages. */
export const plain = (text: string): Phrase => ({ en: text, tanglish: text, ta: text });

const DAY_WORDS: Record<string, Phrase> = {
  Today: { en: "today", tanglish: "innaiku", ta: "இன்று" }, Tomorrow: { en: "tomorrow", tanglish: "naalaiku", ta: "நாளை" },
};
export function dayPhrase(date: IsoDate, today: IsoDate): Phrase {
  const label = formatRelativeDay(date, today);
  return DAY_WORDS[label] ?? plain(label);
}

const BUS_REASONS: Record<BusReason, Phrase> = {
  cheapest: { en: "the cheapest", tanglish: "idhu dhaan cheapest", ta: "மிகக் குறைந்த விலை" },
  "top-rated": { en: "the best rated", tanglish: "nalla rating", ta: "சிறந்த மதிப்பீடு" },
  fastest: { en: "the fastest", tanglish: "seekiram pogum", ta: "வேகமானது" },
  balanced: { en: "a good mix of price and comfort", tanglish: "price um comfort um nallaa irukku", ta: "விலையும் வசதியும் பொருத்தம்" },
};

export interface SpokenOption { label: string; time: string; fareInr: number; /** Said before the fare when one type of seat was asked for. */ seatType?: "sleeper" | "seater" | undefined }
const SEAT_TYPES = { sleeper: { latin: "sleeper", ta: "ஸ்லீப்பர்" }, seater: { latin: "seat", ta: "சீட்" } };

function listOptions(options: readonly SpokenOption[], why: Phrase): Phrase {
  const line = (o: SpokenOption, style: keyof Phrase) => {
    const fare = formatInr(o.fareInr);
    const type = o.seatType ? `${SEAT_TYPES[o.seatType][style === "ta" ? "ta" : "latin"]} ` : "";
    return `${o.label}, ${o.time}, ${type}${{ en: `from ${fare}`, tanglish: `${fare} la irundhu`, ta: `${fare} முதல்` }[style]}`;
  };
  const [best, ...rest] = options;
  if (!best) return plain("");
  const others = (style: keyof Phrase) => rest.map((option) => line(option, style)).join("; ");
  return {
    en: `Best is ${line(best, "en")}, ${why.en}.${rest.length > 0 ? ` Then ${others("en")}.` : ""} Shall I take the first one?`,
    tanglish: `Best: ${line(best, "tanglish")}, ${why.tanglish}.${rest.length > 0 ? ` Apram ${others("tanglish")}.` : ""} Mudhal option edukkatuma?`,
    ta: `சிறந்தது ${line(best, "ta")}, ${why.ta}.${rest.length > 0 ? ` அடுத்து ${others("ta")}.` : ""} முதல் ஒன்றை எடுக்கட்டுமா?`,
  };
}

export function offerBuses(options: readonly SpokenOption[], why: BusReason): Phrase {
  return listOptions(options, BUS_REASONS[why]);
}
export function offerShows(options: readonly SpokenOption[]): Phrase {
  return listOptions(options, { en: "the earliest with enough seats", tanglish: "seats irukura mudhal show", ta: "போதுமான இருக்கை உள்ள முதல் காட்சி" });
}

export function noneLeft(day: Phrase, next: Phrase): Phrase {
  return {
    en: `Nothing is left for ${day.en}. Shall I check ${next.en}?`,
    tanglish: `${day.tanglish} edhuvum illa. ${next.tanglish} paakatuma?`,
    ta: `${day.ta} எதுவும் இல்லை. ${next.ta} பார்க்கட்டுமா?`,
  };
}
export const NOTHING_AT_THAT_TIME: Phrase = {
  en: "Nothing matches that time or type, but these are open.", tanglish: "Andha time illa type la illa, aana idhellaam irukku.", ta: "அந்த நேரத்திலோ வகையிலோ இல்லை, ஆனால் இவை உள்ளன.",
};
export function noDirectBus(from: string, to: string): Phrase {
  return {
    en: `There is no direct bus from ${from} to ${to} here. Which other city works?`,
    tanglish: `${from} la irundhu ${to} ku direct bus illa. Vera endha oor?`,
    ta: `${from} - ${to} நேரடி பஸ் இல்லை. வேறு எந்த ஊர்?`,
  };
}

export function offerRide(best: { name: string; fareInr: number; waitMin: number; travelMin: number; isCheapest: boolean; isFastest: boolean }): Phrase {
  const fare = formatInr(best.fareInr);
  const why: Phrase = best.isCheapest && best.isFastest
    ? { en: "cheapest and fastest", tanglish: "cheapest um fastest um", ta: "விலையும் குறைவு, வேகமும் அதிகம்" }
    : best.isCheapest ? { en: "the cheapest", tanglish: "idhu dhaan cheapest", ta: "மிகக் குறைந்த விலை" }
      : best.isFastest ? { en: "the fastest", tanglish: "seekiram pogum", ta: "வேகமானது" }
        : { en: "the best balance of price and time", tanglish: "price um time um balance ah irukku", ta: "விலையும் நேரமும் சமநிலை" };
  return {
    en: `${best.name} is best now: about ${fare}, ${best.waitMin} min wait and ${best.travelMin} min ride, ${why.en}. This fare is an estimate. Shall I book a demo ride?`,
    tanglish: `Ippo ${best.name} best: sumaar ${fare}, ${best.waitMin} min wait, ${best.travelMin} min ride, ${why.tanglish}. Idhu estimate fare dhaan. Demo ride book pannatuma?`,
    ta: `இப்போது ${best.name} சிறந்தது: சுமார் ${fare}, ${best.waitMin} நிமிடம் காத்திருப்பு, ${best.travelMin} நிமிடம் பயணம், ${why.ta}. இது மதிப்பிட்ட கட்டணம் மட்டுமே. டெமோ ரைடு புக் செய்யட்டுமா?`,
  };
}

export function seatsHeld(seatNos: readonly string[], totalInr: number): Phrase {
  const list = seatNos.join(", ");
  const total = formatInr(totalInr);
  return {
    en: `${seatsLabel(seatNos)} held for 5 minutes, ${total} with the fee.`,
    tanglish: `${seatsLabel(seatNos)} 5 nimishathukku hold panniten, fee oda ${total}.`,
    ta: `இருக்கை ${list} 5 நிமிடத்துக்கு ஒதுக்கப்பட்டது, கட்டணத்துடன் ${total}.`,
  };
}

const FIELDS: Record<PassengerField, Phrase> = {
  name: { en: "name", tanglish: "peru", ta: "பெயர்" }, age: { en: "age", tanglish: "vayasu", ta: "வயது" }, gender: { en: "gender", tanglish: "gender", ta: "பாலினம்" },
};
export function askPassenger(number: number, total: number, name: string, fields: readonly PassengerField[]): Phrase {
  const list = (style: keyof Phrase) => {
    const words = fields.map((field) => FIELDS[field][style]);
    const last = words.pop() ?? "";
    return words.length === 0 ? last : `${words.join(", ")}${style === "en" ? " and" : ","} ${last}`;
  };
  const who = total === 1 ? { en: "the passenger", tanglish: "Passenger", ta: "பயணி" } : { en: `passenger ${number}`, tanglish: `Passenger ${number}`, ta: `பயணி ${number}` };
  return {
    en: `Tell me the ${list("en")} of ${name || who.en}.`,
    tanglish: `${name || who.tanglish} oda ${list("tanglish")} sollunga.`,
    ta: `${name || who.ta}: ${list("ta")} சொல்லுங்கள்.`,
  };
}

export function myBookings(count: number, next: { title: string; startsAt: string } | null): Phrase {
  if (!next) return { en: "You have no upcoming bookings.", tanglish: "Ungaluku varapora booking edhuvum illa.", ta: "உங்களுக்கு வரவிருக்கும் பதிவு எதுவும் இல்லை." };
  const detail = `${next.title}, ${formatDay(next.startsAt)}, ${formatTime(next.startsAt)}`;
  return { en: `You have ${count} bookings. The latest is ${detail}.`, tanglish: `${count} booking irukku. Latest: ${detail}.`, ta: `${count} பதிவுகள் உள்ளன. கடைசியாக: ${detail}.` };
}
export const STOPS_CHANGED: Phrase = { en: "Stop changed.", tanglish: "Stop maathiten.", ta: "நிறுத்தம் மாற்றப்பட்டது." };
