/**
 * Bike fare estimates. No provider publishes a free fare API, so VOYRA uses a
 * transparent formula and always labels the result "Estimated fare":
 *
 *   fare = (base + perKm x km + perMinute x minutes) x rush-hour factor
 */
import { istMinutesOfDay } from "./time";

export const RIDE_PROVIDERS = ["rapido", "uber", "ola", "namma-yatri"] as const;
export type RideProviderId = (typeof RIDE_PROVIDERS)[number];
export type RideBadge = "cheapest" | "fastest" | "best";

interface RideProvider {
  id: RideProviderId;
  name: string;
  website: string;
  baseInr: number;
  perKmInr: number;
  perMinuteInr: number;
  minimumInr: number;
  /** How strongly the price reacts to rush hour: 0 = not at all. */
  surgeSensitivity: number;
  baseWaitMin: number;
  /** Above 1 means a little slower than the average rider. */
  paceFactor: number;
}

const PROVIDERS: readonly RideProvider[] = [
  { id: "rapido", name: "Rapido", website: "https://www.rapido.bike/", baseInr: 18, perKmInr: 7.2, perMinuteInr: 0.5, minimumInr: 30, surgeSensitivity: 0.7, baseWaitMin: 4, paceFactor: 1 },
  { id: "uber", name: "Uber", website: "https://www.uber.com/in/en/", baseInr: 22, perKmInr: 7.8, perMinuteInr: 0.7, minimumInr: 35, surgeSensitivity: 1, baseWaitMin: 3, paceFactor: 0.96 },
  { id: "ola", name: "Ola", website: "https://www.olacabs.com/", baseInr: 20, perKmInr: 7.9, perMinuteInr: 0.6, minimumInr: 35, surgeSensitivity: 0.9, baseWaitMin: 6, paceFactor: 1.02 },
  { id: "namma-yatri", name: "Namma Yatri", website: "https://nammayatri.in/", baseInr: 16, perKmInr: 7.6, perMinuteInr: 0.5, minimumInr: 30, surgeSensitivity: 0.3, baseWaitMin: 7, paceFactor: 1.04 },
];

export interface GeoPoint { lat: number; lng: number }

export interface RideOption {
  providerId: RideProviderId;
  providerName: string;
  website: string;
  estimatedFareInr: number;
  waitMin: number;
  travelMin: number;
  totalMin: number;
  badges: RideBadge[];
  reason: string;
}

const ROAD_FACTOR = 1.35;
const EARTH_RADIUS_KM = 6371;

/** Straight-line distance (haversine) stretched to look like a road distance. */
export function roadDistanceKm(from: GeoPoint, to: GeoPoint): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  const straight = 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
  return Math.round(straight * ROAD_FACTOR * 10) / 10;
}

interface Traffic { speedKmph: number; surge: number; extraWaitMin: number }

export function trafficAt(time: Date): Traffic {
  const hour = istMinutesOfDay(time) / 60;
  const isRushHour = (hour >= 8 && hour < 11) || (hour >= 17 && hour < 21);
  const isLateNight = hour >= 23 || hour < 5;
  if (isRushHour) return { speedKmph: 19, surge: 0.35, extraWaitMin: 3 };
  if (isLateNight) return { speedKmph: 34, surge: 0.2, extraWaitMin: 4 };
  return { speedKmph: 26, surge: 0, extraWaitMin: 0 };
}

/** 0, 1 or 2 minutes, fixed for a given trip so refreshing never changes it. */
function waitVariation(seed: string): number {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 3;
}

export function compareRideOptions(distanceKm: number, time: Date, seed: string): RideOption[] {
  const traffic = trafficAt(time);
  const options = PROVIDERS.map((provider): RideOption => {
    const travelMin = Math.max(3, Math.round((distanceKm / traffic.speedKmph) * 60 * provider.paceFactor));
    const waitMin = provider.baseWaitMin + traffic.extraWaitMin + waitVariation(seed + provider.id);
    const metered = provider.baseInr + provider.perKmInr * distanceKm + provider.perMinuteInr * travelMin;
    const fare = metered * (1 + traffic.surge * provider.surgeSensitivity);
    return {
      providerId: provider.id, providerName: provider.name, website: provider.website,
      estimatedFareInr: Math.max(provider.minimumInr, Math.round(fare)),
      waitMin, travelMin, totalMin: waitMin + travelMin, badges: [], reason: "",
    };
  });
  return addBadges(options);
}

function addBadges(options: RideOption[]): RideOption[] {
  const byFare = [...options].sort((a, b) => a.estimatedFareInr - b.estimatedFareInr || a.totalMin - b.totalMin);
  const byTime = [...options].sort((a, b) => a.totalMin - b.totalMin || a.estimatedFareInr - b.estimatedFareInr);
  const cheapest = byFare[0];
  const fastest = byTime[0];
  if (!cheapest || !fastest) return options;

  // Best overall: fare and total time count equally, each compared with the best value.
  const score = (o: RideOption) =>
    o.estimatedFareInr / cheapest.estimatedFareInr + o.totalMin / fastest.totalMin;
  const best = [...options].sort((a, b) => score(a) - score(b))[0];

  return options
    .map((option) => {
      const badges: RideBadge[] = [];
      if (option === best) badges.push("best");
      if (option === cheapest) badges.push("cheapest");
      if (option === fastest) badges.push("fastest");
      return { ...option, badges, reason: reasonFor(option, badges, cheapest, fastest) };
    })
    .sort((a, b) => score(a) - score(b));
}

function reasonFor(
  option: RideOption, badges: RideBadge[], cheapest: RideOption, fastest: RideOption,
): string {
  const extraInr = option.estimatedFareInr - cheapest.estimatedFareInr;
  const extraMin = option.totalMin - fastest.totalMin;
  if (badges.includes("cheapest") && badges.includes("fastest")) {
    return "Lowest estimated fare and the quickest to reach you.";
  }
  if (badges.includes("best") && badges.includes("cheapest")) {
    return `Lowest estimated fare, and only ${extraMin} min behind the fastest.`;
  }
  if (badges.includes("best") && badges.includes("fastest")) {
    return `Gets you there first for just ₹${extraInr} more than the cheapest.`;
  }
  if (badges.includes("best")) return `Good balance: ₹${extraInr} above the cheapest, ${extraMin} min behind the fastest.`;
  if (badges.includes("cheapest")) return `Lowest estimated fare, but ${extraMin} min slower than the fastest.`;
  if (badges.includes("fastest")) return `Gets you there first, but costs ₹${extraInr} more than the cheapest.`;
  return `₹${extraInr} above the cheapest and ${extraMin} min behind the fastest.`;
}
