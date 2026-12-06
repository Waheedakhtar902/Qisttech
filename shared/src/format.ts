/** "Rs. 80,000" — whole rupees with Pakistani digit grouping. */
export function formatRupees(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-PK")}`;
}
