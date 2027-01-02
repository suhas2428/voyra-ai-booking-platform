import type { BookingData } from "@/lib/store/booking-state";
import { ASK, askPassenger, join, NOTHING_AT_THAT_TIME, offerBuses, offerRide, offerShows, seatsHeld } from "./demo/phrases";
import type { Phrase } from "./language";
import type { ToolOutcome, ToolOutput } from "./tools";
import { missingDetails } from "./tools/seats";

/* How Voyra puts tool results into words. Demo Mode says these lines, and Gemini may choose them. */

/** Three options take almost 20 seconds to say in Tamil. The third one is on the screen, and can still be chosen. */
const MAX_SAID = 2;

export function busOffer(buses: ToolOutput<"searchBuses">["options_best_first"]): Phrase | null {
  const [best] = buses;
  return best ? offerBuses(buses.slice(0, MAX_SAID).map((bus) => ({
    label: bus.operator, time: bus.departs, fareInr: bus.fare_from_inr, seatType: bus.fare_is_for === "cheapest seat" ? undefined : bus.fare_is_for,
  })), best.why) : null;
}

export function showOffer({ shows, time_of_day_available }: ToolOutput<"getShowtimes">): Phrase | null {
  if (shows.length === 0) return null;
  const offer = offerShows(shows.slice(0, MAX_SAID).map((show) => ({
    label: `${show.movie}, ${show.theatre}`, time: show.starts, fareInr: show.fare_from_inr,
  })));
  return time_of_day_available ? offer : join(NOTHING_AT_THAT_TIME, offer);
}

export function rideOffer([best]: ToolOutput<"compareRides">["options_best_first"]): Phrase | null {
  return best ? offerRide({
    name: best.name, fareInr: best.estimated_fare_inr, waitMin: best.wait_min, travelMin: best.travel_min,
    isCheapest: best.badges.includes("cheapest"), isFastest: best.badges.includes("fastest"),
  }) : null;
}

/** The question for the next passenger detail that a bus booking still needs. */
export function askForPassenger(booking: BookingData): Phrase | null {
  const [next] = missingDetails(booking);
  return next ? askPassenger(next.number, booking.hold?.seatNos.length ?? 1, booking.passengers[next.seat]?.name ?? "", next.fields) : null;
}

/** What is still missing before the review, or null when nothing is. */
function askForRest(booking: BookingData): Phrase | null {
  const { selection, hold, whatsapp } = booking;
  if (!selection || (selection.kind !== "ride" && !hold)) return null;
  return (selection.kind === "bus" ? askForPassenger(booking) : null) ?? (whatsapp ? null : ASK.whatsapp);
}

/** Suggests an answer after each tool of one turn. */
export function createSuggester(booking: () => BookingData): (outcome: ToolOutcome | "failed") => Phrase | null {
  let totalInr: number | null = null;
  return (outcome) => {
    // A review that was refused names what is missing.
    if (outcome === "failed") return askForRest(booking());
    switch (outcome.name) {
      case "searchBuses": case "applyFilters": return busOffer(outcome.data.options_best_first);
      case "getShowtimes": return showOffer(outcome.data);
      case "compareRides": return rideOffer(outcome.data.options_best_first);
      case "selectSeats":
        totalInr = outcome.data.total_with_fee_inr;
        return null;
      case "holdSeats": {
        const question = askForRest(booking());
        return question && totalInr !== null ? join(seatsHeld(outcome.data.held_seats, totalInr), question) : question;
      }
      case "fillPassengerDetails": return askForRest(booking());
      default: return null;
    }
  };
}

const QUESTION = /\?|சொல்லுங்க|\b(sollunga|tell me)\b/i;
const lastSentence = (text: string) => text.split(/(?<=[.!?]) /).at(-1) ?? text;

/** The question that ends a suggested answer, for an answer that leaves the traveller with nothing to reply to. */
export function missingQuestion(answer: string, suggested: Phrase | null): Phrase | null {
  if (!suggested || QUESTION.test(answer)) return null;
  return { en: lastSentence(suggested.en), tanglish: lastSentence(suggested.tanglish), ta: lastSentence(suggested.ta) };
}
