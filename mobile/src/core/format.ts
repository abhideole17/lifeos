/** Money stays in decimal strings; BigInt formatting preserves cents beyond Number.MAX_SAFE_INTEGER. */
export function decimal(value: string, positive = false): string {
  const text = value.trim();
  if (!/^-?\d{1,17}(?:\.\d{1,2})?$/.test(text))
    throw new Error("Enter an amount with up to two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const cents =
    BigInt(whole.replace("-", "")) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (positive && (text.startsWith("-") || cents === 0n))
    throw new Error("Enter an amount greater than zero.");
  return `${text.startsWith("-") && cents ? "-" : ""}${BigInt(whole.replace("-", ""))}.${fraction.padEnd(2, "0")}`;
}
export function money(value: string | undefined, currency = "INR"): string {
  if (value === undefined) return "—";
  try {
    const amount = decimal(value);
    const [whole, fraction] = amount.replace("-", "").split(".");
    return `${amount.startsWith("-") ? "−" : ""}${currency === "INR" ? "₹" : currency === "USD" ? "$" : currency === "EUR" ? "€" : `${currency} `}${BigInt(whole).toLocaleString("en-IN")}.${fraction}`;
  } catch {
    return `${currency} ${value}`;
  }
}
export function duration(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 3600)
    .toString()
    .padStart(2, "0")}:${Math.floor((value % 3600) / 60)
    .toString()
    .padStart(2, "0")}:${(value % 60).toString().padStart(2, "0")}`;
}
export function day(
  date = new Date(),
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function dateInput(text: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
    Number.isNaN(Date.parse(text)) ||
    new Date(text).toISOString().slice(0, 10) !== text
  )
    throw new Error("Use a valid date in YYYY-MM-DD format.");
  return text;
}
export function range(period: "today" | "week" | "month", zone?: string) {
  const to = day(new Date(), zone);
  if (period === "today") return { from: to, to };
  const from =
    period === "month"
      ? `${to.slice(0, 8)}01`
      : new Date(new Date(`${to}T12:00:00Z`).getTime() - 6 * 86400000)
          .toISOString()
          .slice(0, 10);
  return { from, to };
}
export function ratio(part: string | number, whole: string | number) {
  const divisor = Number(whole);
  return !Number.isFinite(divisor) || divisor <= 0
    ? 0
    : Math.max(0, Math.min(1, Number(part) / divisor));
}
export function query(values: Record<string, string | number>) {
  return (
    "?" +
    Object.entries(values)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&")
  );
}
