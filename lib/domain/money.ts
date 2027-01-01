const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
});

/** Formats whole rupees the Indian way, for example ₹1,24,500. */
export function formatInr(amount: number): string {
  return rupees.format(amount);
}
