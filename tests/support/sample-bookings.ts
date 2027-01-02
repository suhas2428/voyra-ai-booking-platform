import type { Booking, BookingSummary } from "@/lib/domain/types";

/** Bookings with fixed details, for drawing tickets without a database. */
const PHONE = "+919876543210";
const people = ["Priya Raman", "Arun Prakash", "தமிழ்ச்செல்வி முருகன்", "Venkatanarasimharajuvaripeta Subramaniam Iyer", "D'Souza", "Meena"];

function busSummary(passengers: number): BookingSummary {
  const seats = people.slice(0, passengers).map((name, i) => ({
    seatNo: `U${10 + i}`, category: "upper_berth", priceInr: 1050, passenger: { name, age: 24 + i, gender: "female" as const },
  }));
  return {
    kind: "bus", title: "Chennai to Madurai", subtitle: "Pournami Sleepers, AC Seater / Sleeper", whatsapp: PHONE,
    startsAt: "2027-01-03T18:05:00Z", endsAt: "2027-01-04T01:50:00Z",
    from: { label: "Chennai", detail: "Koyambedu, Near the omni bus stand", time: "2027-01-03T18:05:00Z" },
    to: { label: "Madurai", detail: "Mattuthavani, Integrated bus terminus", time: "2027-01-04T01:50:00Z" },
    bookedBy: "Priya Raman", seats, subtotalInr: 1050 * passengers, feeInr: 42 * passengers, totalInr: 1092 * passengers, isFareEstimated: false,
  };
}

const movieSummary: BookingSummary = {
  kind: "movie", title: "Malligai Express", subtitle: "Tamil, U", whatsapp: PHONE,
  startsAt: "2027-01-03T12:45:00Z", endsAt: "2027-01-03T15:10:00Z",
  from: { label: "Kovai Kottagai", detail: "RS Puram, Coimbatore. Screen 2", time: "2027-01-03T12:45:00Z" }, to: null,
  bookedBy: "Karthik N", seats: ["E5", "E6", "E7"].map((seatNo) => ({ seatNo, category: "prime", priceInr: 180 })),
  subtotalInr: 540, feeInr: 30, totalInr: 570, isFareEstimated: false, movieId: "malligai-express",
};

const rideSummary: BookingSummary = {
  kind: "ride", title: "T Nagar to Guindy", subtitle: "Demo bike ride at Rapido rates", whatsapp: PHONE,
  startsAt: "2027-01-03T12:45:00Z", endsAt: "2027-01-03T13:02:00Z",
  from: { label: "T Nagar", detail: "Chennai. Estimated pickup", time: "2027-01-03T12:45:00Z" },
  to: { label: "Guindy", detail: "5.2 km. Estimated drop", time: "2027-01-03T13:02:00Z" },
  bookedBy: "Nila V", seats: [], subtotalInr: 62, feeInr: 0, totalInr: 62, isFareEstimated: true, providerId: "rapido",
};

function booking(code: string, summary: BookingSummary, status: Booking["status"] = "confirmed"): Booking {
  return { code, kind: summary.kind, status, createdAt: "2027-01-02T05:20:00Z", refundInr: status === "cancelled" ? 1965 : null, isUpcoming: status === "confirmed", summary };
}

export const SAMPLE_BOOKINGS = {
  bus: booking("VYRBXK7UP", busSummary(2)),
  fullBus: booking("VYRQWM4ZH", busSummary(6)),
  movie: booking("VYRZDMWC4", movieSummary),
  ride: booking("VYRRHM3Q2", rideSummary),
  cancelled: booking("VYRCNC2LD", busSummary(2), "cancelled"),
} satisfies Record<string, Booking>;
