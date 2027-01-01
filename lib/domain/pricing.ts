/** All ticket prices are calculated here, on the server, from database values. */
export const MAX_SEATS_PER_BOOKING = 6;
const BOOKING_FEE_RATE = 0.04;
const MAX_BOOKING_FEE_INR = 120;

export interface PriceBreakdown {
  subtotalInr: number;
  feeInr: number;
  totalInr: number;
}

/** Seat price = base fare x category factor, rounded to the nearest ₹5. */
export function seatPrice(baseInr: number, priceFactor: number): number {
  return Math.round((baseInr * priceFactor) / 5) * 5;
}

export function priceSeats(seatPrices: readonly number[]): PriceBreakdown {
  const subtotalInr = seatPrices.reduce((sum, price) => sum + price, 0);
  const feeInr = Math.min(MAX_BOOKING_FEE_INR, Math.round(subtotalInr * BOOKING_FEE_RATE));
  return { subtotalInr, feeInr, totalInr: subtotalInr + feeInr };
}

export function priceRide(fareInr: number): PriceBreakdown {
  return { subtotalInr: fareInr, feeInr: 0, totalInr: fareInr };
}
