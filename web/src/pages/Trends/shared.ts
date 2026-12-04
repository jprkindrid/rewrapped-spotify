import { fmtShortMonth, parsePeriod } from "@/lib/format";
import { useScope } from "@/state/scope";
import type { Interval } from "@/api/types";

/** With no range picked (all time), monthly charts open on your latest two
 *  years: past that, months are too thin to read. Picking a range in the
 *  scope bar, or switching to yearly, shows everything. */
export const MAX_MONTHS = 24;

export function latestMonths<T extends { period: string }>(
    rows: T[],
    cap: boolean
): T[] {
    if (!cap || rows.length <= MAX_MONTHS) return rows;
    return [...rows]
        .sort(
            (a, b) =>
                parsePeriod(a.period).getTime() -
                parsePeriod(b.period).getTime()
        )
        .slice(-MAX_MONTHS);
}

export const LATEST_NOTE = ` Showing your latest ${MAX_MONTHS} months. Pick a range above, or switch to yearly, to see more.`;

/** True when a monthly chart should open on the latest 24 months. */
export function useMonthCap(interval: Interval) {
    const { scope } = useScope();
    return interval === "monthly" && !scope.from && !scope.to;
}

/** Axis ticks that stay readable at any granularity. */
export function tickFor(
    period: string,
    interval: Interval,
    count: number
): string {
    const d = parsePeriod(period);
    if (interval === "yearly") return String(d.getFullYear());
    if (interval === "monthly")
        return count <= 18
            ? fmtShortMonth(d)
            : d.getMonth() === 0
              ? String(d.getFullYear())
              : "";
    return d.getDate() === 1
        ? fmtShortMonth(d)
        : count <= 31
          ? String(d.getDate())
          : "";
}
