import { useState } from "react";
import { Segmented } from "@/components/ui";
import { ChartCard, DataTable } from "@/charts/ChartCard";
import { TimeSeriesChart } from "@/charts/TimeSeriesChart";
import {
    fmtCompact,
    fmtDuration,
    fmtNumber,
    fmtPeriod,
    msToHours,
    parsePeriod,
    plural,
} from "@/lib/format";
import type { FocusResponse } from "@/api/types";
import { pct } from "./shared";

/* ----------------------------------------------------------- over time -- */

export function OverTime({ f }: { f: FocusResponse }) {
    const [mode, setMode] = useState<"time" | "plays" | "share">("time");
    if (f.months.length < 2) return null;

    const short = f.months.length <= 18;
    const monthTick = new Intl.DateTimeFormat(undefined, { month: "short" });
    const data = f.months.map((m) => {
        const d = parsePeriod(m.period);
        return {
            tick: short
                ? monthTick.format(d)
                : d.getMonth() === 0
                  ? String(d.getFullYear())
                  : "",
            label: fmtPeriod(m.period, "monthly"),
            value:
                mode === "time"
                    ? msToHours(m.totalMs)
                    : mode === "plays"
                      ? m.plays
                      : m.share * 100,
        };
    });
    // In plays mode the biggest month is the one with the most plays.
    const byPlays = mode === "plays";
    const peak = f.months.reduce((a, b) =>
        (byPlays ? b.plays > a.plays : b.totalMs > a.totalMs) ? b : a
    );

    return (
        <ChartCard
            title="Over time"
            subtitle={
                <>
                    Their biggest month was{" "}
                    <strong className="text-ink-2 font-semibold">
                        {fmtPeriod(peak.period, "monthly")}
                    </strong>{" "}
                    (
                    {byPlays
                        ? plural(peak.plays, "play")
                        : fmtDuration(peak.totalMs)}
                    , {pct(peak.share)} of that month).
                </>
            }
            actions={
                <Segmented
                    size="sm"
                    label="Measure"
                    value={mode}
                    onChange={setMode}
                    options={[
                        { value: "time", label: "Hours" },
                        { value: "plays", label: "Plays" },
                        { value: "share", label: "% of month" },
                    ]}
                />
            }
            table={
                <DataTable
                    head={["Month", "Listened", "Plays", "% of month"]}
                    rows={f.months.map((m) => [
                        fmtPeriod(m.period, "monthly"),
                        fmtDuration(m.totalMs),
                        fmtNumber(m.plays),
                        pct(m.share),
                    ])}
                />
            }
        >
            <TimeSeriesChart
                data={data}
                valueLabel={
                    mode === "time"
                        ? "Listened"
                        : mode === "plays"
                          ? "Plays"
                          : "Of the month"
                }
                formatValue={(v) =>
                    mode === "time"
                        ? fmtDuration(v * 3_600_000)
                        : mode === "plays"
                          ? fmtNumber(v)
                          : pct(v / 100)
                }
                formatAxis={
                    mode === "share" ? (v) => `${fmtCompact(v)}%` : undefined
                }
                ariaLabel={
                    mode === "time"
                        ? "Hours listened per month"
                        : mode === "plays"
                          ? "Plays per month"
                          : "Percent of each month's listening"
                }
            />
        </ChartCard>
    );
}
