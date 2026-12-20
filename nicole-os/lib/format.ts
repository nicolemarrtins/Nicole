/** Fixed locale so server and client render identically. */
export function formatMoney(amount: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat("en-IE", {
      style: "currency",
      currency: currency || "EUR",
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency ?? ""}`.trim();
  }
}

export const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "BRL"] as const;
