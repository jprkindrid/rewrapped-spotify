import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import { QueryState } from "@/components/QueryState";
import { Card, Segmented } from "@/components/ui";
import { ChartCard, DataTable } from "@/charts/ChartCard";
import { CalendarHeatmap, WeekHeatmap } from "@/charts/Heatmaps";
import { TimeSeriesChart } from "@/charts/TimeSeriesChart";
import { localClockGrid, peakOf } from "@/lib/clock";
import {
    WEEKDAYS,
    fmtDuration,
    fmtHour,
    fmtNumber,
    isoDay,
    msToHours,
    plural,
} from "@/lib/format";
import { useClock, useStreaks } from "@/lib/queries";

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function HabitsPage() {
    return (
        <div className="flex flex-col gap-6">
            <h1 className="display text-5xl">Habits</h1>
            <Streaks />
            <Week />
            <Calendar />
        </div>
    );
}

function Streaks() {
    const s = useStreaks();
    const tiles = s.data
        ? [
              {
                  label: "Latest streak",
                  value: plural(s.data.currentStreak, "day"),
              },
              {
                  label: "Longest streak",
                  value: plural(s.data.longestStreak, "day"),
              },
              {
                  label: "Days with music",
                  value: fmtNumber(s.data.totalActiveDays),
              },
          ]
        : null;
    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(tiles ?? [0, 1, 2].map(() => null)).map((t, i) =>
                t ? (
                    <Card key={t.label} className="p-5">
                        <p className="text-ink-3 text-sm">{t.label}</p>
                        <p className="mt-1 text-3xl font-semibold tracking-tight">
                            {t.value}
                        </p>
                    </Card>
                ) : (
                    <div key={i} className="skeleton h-28 rounded-2xl" />
                )
            )}
        </div>
    );
}

function Week() {
    const clock = useClock();
    const grid = clock.data ? localClockGrid(clock.data) : null;
    const peak = grid ? peakOf(grid) : null;
    const order = [1, 2, 3, 4, 5, 6, 0];

    return (
        <>
            <ChartCard
                title="Your week"
                subtitle={`Listening by day and hour, in your time zone (${tz}).`}
                table={
                    grid && (
                        <DataTable
                            head={["Day", "Total", "Busiest hour"]}
                            rows={order.map((d) => {
                                const h = grid[d].indexOf(Math.max(...grid[d]));
                                return [
                                    WEEKDAYS[d],
                                    fmtDuration(
                                        grid[d].reduce((a, b) => a + b, 0)
                                    ),
                                    fmtHour(h),
                                ];
                            })}
                        />
                    )
                }
            >
                <QueryState
                    isPending={clock.isPending}
                    error={clock.error}
                    isEmpty={!!peak && peak.cell.ms === 0}
                    skeleton={<div className="skeleton h-56" />}
                >
                    {grid && peak && (
                        <>
                            <p className="text-ink-2 mb-5 text-sm">
                                Your busiest hour is{" "}
                                <strong className="text-ink font-semibold">
                                    {WEEKDAYS[peak.cell.day]} at{" "}
                                    {fmtHour(peak.cell.hour)}
                                </strong>
                                .
                            </p>
                            <WeekHeatmap grid={grid} />
                        </>
                    )}
                </QueryState>
            </ChartCard>

            {peak && peak.cell.ms > 0 && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                    <ChartCard
                        title="Your day"
                        subtitle="Hours listened, by hour of day"
                    >
                        <TimeSeriesChart
                            height={200}
                            data={peak.byHour.map((ms, h) => ({
                                tick: h % 3 === 0 ? fmtHour(h) : "",
                                label: `${fmtHour(h)}–${fmtHour((h + 1) % 24)}`,
                                value: msToHours(ms),
                            }))}
                            valueLabel="Listened"
                            formatValue={(v) => fmtDuration(v * 3_600_000)}
                            ariaLabel="Hours listened by hour of day"
                        />
                    </ChartCard>
                    <ChartCard
                        title="Your weekdays"
                        subtitle="Hours listened, by day"
                    >
                        <TimeSeriesChart
                            height={200}
                            data={order.map((d) => ({
                                tick: WEEKDAYS[d].slice(0, 2),
                                label: WEEKDAYS[d],
                                value: msToHours(peak.byDay[d]),
                            }))}
                            valueLabel="Listened"
                            formatValue={(v) => fmtDuration(v * 3_600_000)}
                            ariaLabel="Hours listened by weekday"
                        />
                    </ChartCard>
                </div>
            )}
        </>
    );
}

function Calendar() {
    const s = useStreaks();
    const navigate = useNavigate();
    // A day opens On this day for that date, scrolled to its year.
    const openDay = (d: Date) =>
        navigate({
            to: "/you/on-this-day",
            search: (prev) => ({
                ...prev,
                day: isoDay(d).slice(5),
                year: d.getFullYear(),
            }),
        });
    const cal = s.data?.calendar ?? [];
    const days = new Map(cal.map((c) => [c.day, c.value]));
    const years = [...new Set(cal.map((c) => Number(c.day.slice(0, 4))))].sort(
        (a, b) => b - a
    );
    const [picked, setPicked] = useState<number | null>(null);
    const year = picked !== null && years.includes(picked) ? picked : years[0];
    const yearTotal = cal.filter((c) => c.day.startsWith(String(year))).length;

    return (
        <ChartCard
            title="Every day"
            subtitle={
                year
                    ? `${plural(yearTotal, "day")} with music in ${year}`
                    : undefined
            }
            actions={
                years.length > 1 && (
                    <div className="max-w-full overflow-x-auto sm:max-w-80">
                        <Segmented
                            size="sm"
                            label="Year"
                            value={String(year)}
                            onChange={(y) => setPicked(Number(y))}
                            options={years.map((y) => ({
                                value: String(y),
                                label: String(y),
                            }))}
                        />
                    </div>
                )
            }
        >
            <QueryState
                isPending={s.isPending}
                error={s.error}
                isEmpty={!cal.length}
                skeleton={<div className="skeleton h-36" />}
            >
                {year && (
                    <CalendarHeatmap
                        days={days}
                        year={year}
                        onSelect={openDay}
                    />
                )}
            </QueryState>
        </ChartCard>
    );
}
