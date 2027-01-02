import { formatInr } from "@/lib/domain/money";
import { formatPhone } from "@/lib/domain/phone";
import { seatsLabel } from "@/lib/domain/seats";
import { formatDay, formatTime } from "@/lib/domain/time";
import type { BookingSummary } from "@/lib/domain/types";
import { spellOut, type Phrase } from "./language";

/**
 * What Voyra reads aloud before booking or cancelling. It is built here from
 * the database summary, never written by the AI, so every detail is true.
 */
function namesOf(summary: BookingSummary): string {
  const names = summary.seats.flatMap((seat) => (seat.passenger ? [seat.passenger.name] : []));
  return names.length > 0 ? names.join(", ") : summary.bookedBy;
}

/** Route or show, date, time, seats, names and total, as one list. */
function details(summary: BookingSummary): Phrase {
  const seatNos = summary.seats.map((seat) => seat.seatNo);
  const seats = seatNos.join(", ");
  const when = `${formatDay(summary.startsAt)}, ${formatTime(summary.startsAt)}`;
  const names = namesOf(summary);
  const total = formatInr(summary.totalInr);
  const place = summary.kind === "movie" ? summary.from.label : summary.subtitle;
  const fare = summary.isFareEstimated
    ? { en: `Estimated fare ${total}`, tanglish: `Estimated fare ${total}`, ta: `மதிப்பிட்ட கட்டணம் ${total}` }
    : { en: `Total ${total}`, tanglish: `Mothham ${total}`, ta: `மொத்தம் ${total}` };
  const boarding = summary.kind === "bus" ? summary.from.detail.split(",")[0] : null;
  return {
    en: [`${summary.title}, ${place}`, when, seats && seatsLabel(seatNos), `For ${names}`, boarding && `Boarding at ${boarding}`, fare.en]
      .filter(Boolean).join(". "),
    tanglish: [`${summary.title}, ${place}`, when, seats && seatsLabel(seatNos), `${names} perla`, boarding && `${boarding} la yerunga`, fare.tanglish]
      .filter(Boolean).join(". "),
    ta: [`${summary.title}, ${place}`, when, seats && `இருக்கை ${seats}`, `பெயர் ${names}`, boarding && `ஏறும் இடம் ${boarding}`, fare.ta]
      .filter(Boolean).join(". "),
  };
}

export function bookingReadBack(summary: BookingSummary): Phrase {
  const facts = details(summary);
  const phone = summary.whatsapp ? formatPhone(summary.whatsapp) : null;
  const send: Phrase = phone ? {
    en: ` PDF ticket to WhatsApp ${phone}.`, tanglish: ` PDF ticket WhatsApp ${phone} ku.`, ta: ` PDF டிக்கெட் வாட்ஸ்அப் ${phone} எண்ணுக்கு.`,
  } : { en: "", tanglish: "", ta: "" };
  return {
    en: `Please check. ${facts.en}.${send.en} Shall I book it?`,
    tanglish: `Check pannunga. ${facts.tanglish}.${send.tanglish} Book pannatuma?`,
    ta: `சரிபாருங்கள். ${facts.ta}.${send.ta} புக் செய்யட்டுமா?`,
  };
}

export function cancellationReadBack(summary: BookingSummary, code: string, refundInr: number): Phrase {
  const facts = details(summary);
  const refund = formatInr(refundInr);
  return {
    en: `Cancel booking ${code}? ${facts.en}. Demo refund ${refund}. Shall I cancel it?`,
    tanglish: `Booking ${code} cancel pannanuma? ${facts.tanglish}. Demo refund ${refund}. Cancel pannatuma?`,
    ta: `பதிவு ${code}. ${facts.ta}. டெமோ ரீஃபண்ட் ${refund}. ரத்து செய்யட்டுமா?`,
  };
}

export const ASK_LOGIN: Phrase = {
  en: "Please log in on the screen first. I never take passwords by voice. We will continue right after.",
  tanglish: "Mudhalla screen la login pannunga. Password ah voice la sollaadheenga. Apram idhe edathula continue pannalaam.",
  ta: "முதலில் திரையில் லாகின் செய்யுங்கள். பாஸ்வேர்டை குரலில் சொல்ல வேண்டாம். அதன்பின் இங்கிருந்தே தொடரலாம்.",
};

export const NOT_BOOKED: Record<"book" | "cancel", Phrase> = {
  book: {
    en: "Okay, nothing is booked. Tell me what to change.",
    tanglish: "Seri, edhuvum book pannala. Enna maathanum nu sollunga.",
    ta: "சரி, எதுவும் புக் செய்யவில்லை. என்ன மாற்ற வேண்டும் என்று சொல்லுங்கள்.",
  },
  cancel: {
    en: "Okay, your booking stays as it is.",
    tanglish: "Seri, unga booking apdiye irukku.",
    ta: "சரி, உங்கள் பதிவு அப்படியே உள்ளது.",
  },
};

export const PENDING_EXPIRED: Phrase = {
  en: "That summary is more than 5 minutes old, so nothing is booked. Ask me to check it again.",
  tanglish: "Andha summary 5 nimisham thaandiduchu, so edhuvum book aagala. Marupadiyum check panna sollunga.",
  ta: "அந்த விவரம் 5 நிமிடம் கடந்துவிட்டது, எதுவும் புக் ஆகவில்லை. மீண்டும் சரிபார்க்கச் சொல்லுங்கள்.",
};

export function bookedPhrase(code: string): Phrase {
  return {
    en: `Booked! Your booking ID is ${code}. Here is your ticket.`,
    tanglish: `Book aayiduchu! Unga booking ID ${code}. Idho unga ticket.`,
    ta: `புக் ஆகிவிட்டது! உங்கள் பதிவு எண் ${code}. இதோ உங்கள் டிக்கெட்.`,
  };
}

export function cancelledPhrase(code: string, refundInr: number): Phrase {
  const refund = formatInr(refundInr);
  return {
    en: `Booking ${code} is cancelled. Your demo refund is ${refund}.`,
    tanglish: `Booking ${code} cancel aayiduchu. Demo refund ${refund}.`,
    ta: `பதிவு ${code} ரத்து செய்யப்பட்டது. டெமோ ரீஃபண்ட் ${refund}.`,
  };
}

/** The same sentence with the ID spelled out, for the voice only. */
export function withSpokenCode(phrase: Phrase, code: string): Phrase {
  const spoken = spellOut(code);
  return { en: phrase.en.replace(code, spoken), tanglish: phrase.tanglish.replace(code, spoken), ta: phrase.ta.replace(code, spoken) };
}
