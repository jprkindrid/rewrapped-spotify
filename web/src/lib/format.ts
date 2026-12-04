import type { Interval } from "@/api/types";

const nf = new Intl.NumberFormat();
const compact = new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 1,
});

// Up to two decimals, trailing zeros dropped: 0.5 → "0.5", 1 → "1".
const small = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export const fmtNumber = (n: number) => nf.format(Math.round(n));
/** For chart axes and values. Small numbers keep their decimals: axis
 *  ticks for a short series step by 0.5 or 0.25, and rounding those would
 *  label several gridlines with the same number. */
export const fmtCompact = (n: number) =>
    Math.abs(n) < 10
        ? small.format(n)
        : n < 10_000
          ? nf.format(Math.round(n))
          : compact.format(n);

export const msToHours = (ms: number) => ms / 3_600_000;
export const msToMinutes = (ms: number) => ms / 60_000;

/** "1,284 hrs", "42 min": one unit, rounded, for headline numbers. */
export function fmtListen(ms: number): string {
    const h = msToHours(ms);
    if (h >= 1) return `${fmtNumber(h)} hr${Math.round(h) === 1 ? "" : "s"}`;
    return `${fmtNumber(msToMinutes(ms))} min`;
}

/** "12h 05m": precise, for tooltips and tables. */
export function fmtDuration(ms: number): string {
    const totalMin = Math.round(ms / 60_000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h === 0) return `${m}m`;
    return `${nf.format(h)}h ${String(m).padStart(2, "0")}m`;
}

export const plural = (n: number, one: string, many = one + "s") =>
    `${fmtNumber(n)} ${n === 1 ? one : many}`;

/** Server periods are "2024", "2024-3" or "2024-3-7" (local midnight). */
export function parsePeriod(period: string): Date {
    const [y, m = 1, d = 1] = period.split("-").map(Number);
    return new Date(y, m - 1, d);
}

/** Calendar days "YYYY-MM-DD" as local dates (no UTC shift). */
export const parseDay = parsePeriod;

const monthYear = new Intl.DateTimeFormat(undefined, {
    month: "short",
    year: "numeric",
});
const shortMonth = new Intl.DateTimeFormat(undefined, { month: "short" });
const dayFmt = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
});

export const fmtDay = (d: Date) => dayFmt.format(d);
const monthDay = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
});
export const fmtMonthDay = (d: Date) => monthDay.format(d);
export const fmtMonthYear = (d: Date) => monthYear.format(d);
export const fmtShortMonth = (d: Date) => shortMonth.format(d);

export function fmtPeriod(period: string, interval: Interval): string {
    const d = parsePeriod(period);
    if (interval === "yearly") return String(d.getFullYear());
    if (interval === "monthly") return monthYear.format(d);
    return dayFmt.format(d);
}

/** YYYY-MM-DD for a local date (what <input type="date"> speaks). */
export function isoDay(d: Date): string {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function fmtHour(h: number): string {
    const d = new Date(2000, 0, 1, h);
    return new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(d);
}
