import { formatInr } from "@/lib/domain/money";
import { formatPhone } from "@/lib/domain/phone";
import { seatsLabel } from "@/lib/domain/seats";
import { formatDay, formatTime } from "@/lib/domain/time";
import type { BookingSummary } from "@/lib/domain/types";
import type { Phrase } from "./language";
import { inPlace, isCity, tamilName, toPlace } from "./tamil/names";

/**
 * What Voyra reads aloud before booking or cancelling. It is built here from
 * the database summary, never written by the AI, so every detail is true.
 */
function namesOf(summary: BookingSummary): string {
  const names = summary.seats.flatMap((seat) => (seat.passenger ? [seat.passenger.name] : []));
  return names.length > 0 ? names.join(", ") : summary.bookedBy;
}

/** "Chennai to Madurai", "T Nagar to Guindy", or a film. In Tamil a city gets its Tamil endings. Areas are said the short way, as people do. */
export function titlePhrase(title: string): Phrase {
  const [from, to] = title.split(" to ");
  return { en: title, tanglish: title, ta: !from || !to ? tamilName(title) : isCity(from) ? `${inPlace(from)} இருந்து ${toPlace(to)}` : `${tamilName(from)} டு ${tamilName(to)}` };
}

const RIDE_APP = /^Demo bike ride at (.+) rates$/;
/** "Demo bike ride at Uber rates" is stored in English. */
const placeInTamil = (place: string) => place.replace(RIDE_APP, "$1 கட்டணத்துல டெமோ பைக் ரைடு");

/** Route or show, date, time, seats, names and total, as one list. */
function details(summary: BookingSummary): Phrase {
  const seatNos = summary.seats.map((seat) => seat.seatNo);
  const seats = seatNos.join(", ");
  const when = `${formatDay(summary.startsAt)}, ${formatTime(summary.startsAt)}`;
  const names = namesOf(summary);
  const total = formatInr(summary.totalInr);
  const place = summary.kind === "movie" ? summary.from.label : summary.subtitle;
  const fare = summary.isFareEstimated
    ? { en: `Estimated fare ${total}`, tanglish: `Estimated fare ${total}`, ta: `தோராயமான கட்டணம் ${total}` }
    : { en: `Total ${total}`, tanglish: `Mothham ${total}`, ta: `மொத்தம் ${total}` };
  const title = titlePhrase(summary.title);
  const boarding = summary.kind === "bus" ? summary.from.detail.split(",")[0] : null;
  return {
    en: [`${title.en}, ${place}`, when, seats && seatsLabel(seatNos), `For ${names}`, boarding && `Boarding at ${boarding}`, fare.en]
      .filter(Boolean).join(". "),
    tanglish: [`${title.tanglish}, ${place}`, when, seats && seatsLabel(seatNos), `${names} perla`, boarding && `${boarding} la yerunga`, fare.tanglish]
      .filter(Boolean).join(". "),
    ta: [`${title.ta}, ${placeInTamil(place)}`, when, seats && `சீட் ${seats}`, `பேரு ${names}`, boarding && `ஏறுற இடம் ${boarding}`, fare.ta]
      .filter(Boolean).join(". "),
  };
}

export function bookingReadBack(summary: BookingSummary): Phrase {
  const facts = details(summary);
  const phone = summary.whatsapp ? formatPhone(summary.whatsapp) : null;
  const send: Phrase = phone ? {
    en: ` PDF ticket to WhatsApp number ${phone}.`, tanglish: ` PDF ticket WhatsApp ${phone} ku.`, ta: ` PDF டிக்கெட் வாட்ஸ்அப்ல ${phone} நம்பருக்கு.`,
  } : { en: "", tanglish: "", ta: "" };
  return {
    en: `Please check. ${facts.en}.${send.en} Shall I book it?`,
    tanglish: `Check pannunga. ${facts.tanglish}.${send.tanglish} Book pannatuma?`,
    ta: `ஒரு தடவை சரிபாருங்க. ${facts.ta}.${send.ta} புக் பண்ணட்டுமா?`,
  };
}

export function cancellationReadBack(summary: BookingSummary, code: string, refundInr: number): Phrase {
  const facts = details(summary);
  const refund = formatInr(refundInr);
  return {
    en: `Cancel booking ${code}? ${facts.en}. Demo refund ${refund}. Shall I cancel it?`,
    tanglish: `Booking ${code} cancel pannanuma? ${facts.tanglish}. Demo refund ${refund}. Cancel pannatuma?`,
    ta: `புக்கிங் ${code} கேன்சல் பண்ணணுமா? ${facts.ta}. டெமோ ரீஃபண்ட் ${refund}. கேன்சல் பண்ணட்டுமா?`,
  };
}

export const ASK_LOGIN: Phrase = {
  en: "Please log in on the screen first. I never take passwords by voice. We will continue right after.",
  tanglish: "Mudhalla screen la login pannunga. Password ah voice la sollaadheenga. Apram idhe edathula continue pannalaam.",
  ta: "முதல்ல ஸ்க்ரீன்ல லாகின் பண்ணுங்க. பாஸ்வேர்டை வாய்ல சொல்ல வேண்டாம். அப்புறம் இங்க இருந்தே தொடரலாம்.",
};

export const NOT_BOOKED: Record<"book" | "cancel", Phrase> = {
  book: {
    en: "Okay, nothing is booked. Tell me what to change.",
    tanglish: "Seri, edhuvum book pannala. Enna maathanum nu sollunga.",
    ta: "சரி, எதுவும் புக் பண்ணல. என்ன மாத்தணும்னு சொல்லுங்க.",
  },
  cancel: {
    en: "Okay, your booking stays as it is.",
    tanglish: "Seri, unga booking apdiye irukku.",
    ta: "சரி, உங்க புக்கிங் அப்படியே இருக்கு.",
  },
};

export const PENDING_EXPIRED: Phrase = {
  en: "That summary is more than 5 minutes old, so nothing is booked. Ask me to check it again.",
  tanglish: "Andha summary 5 nimisham thaandiduchu, so edhuvum book aagala. Marupadiyum check panna sollunga.",
  ta: "5 நிமிஷம் தாண்டிடுச்சு, அதனால எதுவும் புக் ஆகல. மறுபடியும் சரிபார்க்கச் சொல்லுங்க.",
};

export function bookedPhrase(code: string): Phrase {
  return {
    en: `Booked! Your booking ID is ${code}. Here is your ticket.`,
    tanglish: `Book aayiduchu! Unga booking ID ${code}. Idho unga ticket.`,
    ta: `புக் ஆயிடுச்சு! உங்க புக்கிங் நம்பர் ${code}. இதோ உங்க டிக்கெட்.`,
  };
}

export function cancelledPhrase(code: string, refundInr: number): Phrase {
  const refund = formatInr(refundInr);
  return {
    en: `Booking ${code} is cancelled. Your demo refund is ${refund}.`,
    tanglish: `Booking ${code} cancel aayiduchu. Demo refund ${refund}.`,
    ta: `புக்கிங் ${code} கேன்சல் ஆயிடுச்சு. டெமோ ரீஃபண்ட் ${refund}.`,
  };
}

export const UNCLEAR_NUMBER: Phrase = {
  en: "That does not look like a full WhatsApp number. Please say all 10 digits together, or type them.",
  tanglish: "Andha WhatsApp number muzhusa illa. 10 digits um serthu sollunga, illa type pannunga.",
  ta: "அந்த வாட்ஸ்அப் நம்பர் முழுசா இல்லைங்க. 10 நம்பரையும் சேர்த்து சொல்லுங்க, இல்லைன்னா டைப் பண்ணுங்க.",
};
