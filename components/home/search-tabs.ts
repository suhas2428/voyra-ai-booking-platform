import type { BookingKind } from "@/lib/domain/types";

export const SEARCH_TABS: readonly { kind: BookingKind; label: string; headline: string; line: string }[] = [
  { kind: "bus", label: "Bus", headline: "Sleep in one city, wake up in another.", line: "Night and day buses between 12 South Indian cities." },
  { kind: "movie", label: "Movies", headline: "The lights go down at 9:45.", line: "Tonight's films in 8 theatres across five cities." },
  { kind: "ride", label: "Bike", headline: "Four bike apps, one honest answer.", line: "Estimated fare, pickup wait and travel time side by side." },
];
