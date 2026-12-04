import { useState } from "react";
import { QueryState } from "@/components/QueryState";
import { Segmented } from "@/components/ui";
import { ChartCard, DataTable } from "@/charts/ChartCard";
import { TimeSeriesChart, type Point } from "@/charts/TimeSeriesChart";
import { fmtCompact, fmtNumber, fmtPeriod } from "@/lib/format";
import { useDiversity } from "@/api/queries";
import type { Interval } from "@/api/types";
import { latestMonths, LATEST_NOTE, useMonthCap, tickFor } from "./shared";

export function Variety({ initial }: { initial: "monthly" | "yearly" }) {
    const [interval, setPeriod] = useState<Interval>(initial);
    const div = useDiversity(interval);
    const all = div.data ?? [];
    const cap = useMonthCap(interval);
    const rows = latestMonths(all, cap);
    const series = (key: "uniqueArtists" | "uniqueTracks"): Point[] =>
        rows.map((e) => ({
            tick: tickFor(e.period, interval, rows.length),
            label: fmtPeriod(e.period, interval),
            value: e[key],
        }));

    return (
        <ChartCard
            title="Variety"
            subtitle={`Different artists and tracks you played each ${interval === "yearly" ? "year" : "month"}. Separate scales: tracks always outnumber artists.${rows.length < all.length ? LATEST_NOTE : ""}`}
            actions={
                <Segmented
                    size="sm"
                    label="Interval"
                    value={interval}
                    onChange={setPeriod}
                    options={[
                        { value: "monthly", label: "Monthly" },
                        { value: "yearly", label: "Yearly" },
                    ]}
                />
            }
            table={
                rows.length > 0 && (
                    <DataTable
                        head={["Period", "Artists", "Tracks"]}
                        rows={rows.map((e) => [
                            fmtPeriod(e.period, interval),
                            fmtNumber(e.uniqueArtists),
                            fmtNumber(e.uniqueTracks),
                        ])}
                    />
                )
            }
        >
            <QueryState
                isPending={div.isPending}
                error={div.error}
                isEmpty={!rows.length}
                skeleton={<div className="skeleton h-52" />}
            >
                <div className="grid gap-6 md:grid-cols-2">
                    <div>
                        <h3 className="text-ink-2 mb-2 text-sm font-medium">
                            Unique artists
                        </h3>
                        <TimeSeriesChart
                            data={series("uniqueArtists")}
                            height={200}
                            color="var(--s1)"
                            valueLabel="Artists"
                            formatValue={fmtNumber}
                            formatAxis={fmtCompact}
                            ariaLabel="Unique artists per period"
                        />
                    </div>
                    <div>
                        <h3 className="text-ink-2 mb-2 text-sm font-medium">
                            Unique tracks
                        </h3>
                        <TimeSeriesChart
                            data={series("uniqueTracks")}
                            height={200}
                            color="var(--s1)"
                            valueLabel="Tracks"
                            formatValue={fmtNumber}
                            formatAxis={fmtCompact}
                            ariaLabel="Unique tracks per period"
                        />
                    </div>
                </div>
            </QueryState>
        </ChartCard>
    );
}
