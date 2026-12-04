import { Link } from "@tanstack/react-router";
import { QueryState } from "@/components/QueryState";
import { ChartCard } from "@/charts/ChartCard";
import { TimeSeriesChart } from "@/charts/TimeSeriesChart";
import {
    fmtCompact,
    fmtDuration,
    fmtPeriod,
    msToHours,
    parsePeriod,
} from "@/lib/format";
import { useDataSpan, useListeningTime } from "@/api/queries";
import { scopeDays, useScope } from "@/state/scope";
import type { Interval } from "@/api/types";

/** Pick a granularity that gives a readable number of points. */
function autoInterval(days: number): Interval {
    if (days <= 92) return "daily";
    return "monthly";
}

export function OverTime() {
    const { scope } = useScope();
    const span = useDataSpan();
    const interval = autoInterval(scopeDays(scope, span.data?.first));
    const time = useListeningTime(interval);
    const data = (time.data ?? []).map((e) => {
        const d = parsePeriod(e.period);
        return {
            tick:
                interval === "daily"
                    ? String(d.getDate())
                    : d.getMonth() === 0
                      ? String(d.getFullYear())
                      : "",
            label: fmtPeriod(e.period, interval),
            value: msToHours(e.totalMs),
        };
    });
    // Month ticks: only label Januaries, unless the range is short.
    if (interval === "monthly" && data.length <= 18) {
        (time.data ?? []).forEach((e, i) => {
            data[i].tick = new Intl.DateTimeFormat(undefined, {
                month: "short",
            }).format(parsePeriod(e.period));
        });
    }

    return (
        <ChartCard
            title="Listening over time"
            subtitle={`Hours per ${interval === "daily" ? "day" : "month"}`}
            actions={
                <Link
                    to="/you/trends"
                    search={true}
                    className="text-ink-2 hover:text-ink inline-flex items-center gap-1 text-sm font-medium"
                >
                    More trends
                </Link>
            }
        >
            <QueryState
                isPending={time.isPending}
                error={time.error}
                isEmpty={data.length === 0}
                skeleton={<div className="skeleton h-60" />}
            >
                <TimeSeriesChart
                    data={data}
                    valueLabel="Hours"
                    formatValue={(v) => fmtDuration(v * 3_600_000)}
                    formatAxis={fmtCompact}
                    ariaLabel="Hours listened over time"
                />
            </QueryState>
        </ChartCard>
    );
}
