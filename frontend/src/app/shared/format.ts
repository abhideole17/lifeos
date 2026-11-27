import { Pipe, PipeTransform } from "@angular/core";
@Pipe({ name: "money", standalone: true })
export class Money implements PipeTransform {
  transform(
    value: number | string | null | undefined,
    currency = "INR",
    _compact = false,
  ) {
    const raw = String(value ?? "0");
    const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(raw);
    if (!match) return "—";
    const fraction = (match[3] || "").padEnd(2, "0");
    const parts = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).formatToParts(BigInt(match[2]));
    const lastInteger = parts.map((p) => p.type).lastIndexOf("integer");
    const result = parts
      .map(
        (p, i) =>
          p.value +
          (i === lastInteger && fraction !== "00" ? "." + fraction : ""),
      )
      .join("");
    return (match[1] ? "−" : "") + result;
  }
}
@Pipe({ name: "duration", standalone: true })
export class Duration implements PipeTransform {
  transform(seconds: number | string | null | undefined) {
    const s = Math.max(0, Math.floor(Number(seconds || 0)));
    return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  }
}
@Pipe({ name: "timerClock", standalone: true })
export class TimerClock implements PipeTransform {
  transform(seconds: number) {
    const s = Math.max(0, Math.floor(seconds));
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  }
}
