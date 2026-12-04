import { useState } from "react";
import { QueryState } from "@/components/QueryState";
import { Segmented } from "@/components/ui";
import { ChartCard, DataTable } from "@/charts/ChartCard";
import { TimeSeriesChart, type Point } from "@/charts/TimeSeriesChart";
import { fmtDuration, fmtPeriod, msToHours } from "@/lib/format";
import { useListeningTime } from "@/api/queries";
import type { Interval } from "@/api/types";
import { latestMonths, LATEST_NOTE, useMonthCap, tickFor } from "./shared";

export function TimeListened({ initial }: { initial: Interval }) {
    const [interval, setPeriod] = useState<Interval>(initial);
    const time = useListeningTime(interval);
    const all = time.data ?? [];
    const cap = useMonthCap(interval);
    const rows = latestMonths(all, cap);
    const data: Point[] = rows.map((e) => ({
        tick: tickFor(e.period, interval, rows.length),
        label: fmtPeriod(e.period, interval),
        value: msToHours(e.totalMs),
    }));
    const best = rows.reduce(
        (b, e) => (e.totalMs > (b?.totalMs ?? 0) ? e : b),
        rows[0]
    );

    return (
        <ChartCard
            title="Time listened"
            subtitle={
                <>
                    Hours per{" "}
                    {interval === "daily"
                        ? "day"
                        : interval === "monthly"
                          ? "month"
                          : "year"}
                    {best && (
                        <>
                            {" "}
                            . Peak: {fmtPeriod(best.period, interval)} (
                            {fmtDuration(best.totalMs)})
                        </>
                    )}
                    {interval === "daily" &&
                        ". Daily view covers at most the last 365 days of the range"}
                    {rows.length < all.length && "." + LATEST_NOTE}
                </>
            }
            actions={
                <Segmented
                    size="sm"
                    label="Interval"
                    value={interval}
                    onChange={setPeriod}
                    options={[
                        { value: "daily", label: "Daily" },
                        { value: "monthly", label: "Monthly" },
                        { value: "yearly", label: "Yearly" },
                    ]}
                />
            }
            table={
                rows.length > 0 && (
                    <DataTable
                        head={["Period", "Time"]}
                        rows={rows.map((e) => [
                            fmtPeriod(e.period, interval),
                            fmtDuration(e.totalMs),
                        ])}
                    />
                )
            }
        >
            <QueryState
                isPending={time.isPending}
                error={time.error}
                isEmpty={!rows.length}
                skeleton={<div className="skeleton h-60" />}
            >
                <TimeSeriesChart
                    data={data}
                    valueLabel="Listened"
                    formatValue={(v) => fmtDuration(v * 3_600_000)}
                    ariaLabel="Hours listened over time"
                />
            </QueryState>
        </ChartCard>
    );
}
