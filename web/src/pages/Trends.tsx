import { useState } from "react";
import { Monitor } from "lucide-react";

import { QueryState } from "@/components/QueryState";
import { Segmented } from "@/components/ui";
import { BumpChart } from "@/charts/BumpChart";
import { ChartCard, DataTable } from "@/charts/ChartCard";
import { TimeSeriesChart, type Point } from "@/charts/TimeSeriesChart";
import {
    fmtCompact,
    fmtDuration,
    fmtNumber,
    fmtPeriod,
    fmtShortMonth,
    msToHours,
    parsePeriod,
} from "@/lib/format";
import {
    useBump,
    useDataSpan,
    useDiversity,
    useListeningTime,
} from "@/lib/queries";
import { scopeDays, useScope } from "@/lib/scope";
import type { BumpEntry, Entity, Interval } from "@/lib/types";

/** With no range picked (all time), monthly charts open on your latest two
 *  years: past that, months are too thin to read. Picking a range in the
 *  scope bar, or switching to yearly, shows everything. */
const MAX_MONTHS = 24;

function latestMonths<T extends { period: string }>(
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

/** Same cut for rankings: keep the latest 24 months across every line,
 *  and drop anything that was only in the top 10 before them. */
function latestBumpMonths(entries: BumpEntry[], cap: boolean) {
    if (!cap) return { entries, trimmed: false };
    const all = [
        ...new Set(entries.flatMap((e) => e.timeline.map((t) => t.period))),
    ];
    if (all.length <= MAX_MONTHS) return { entries, trimmed: false };
    const keep = new Set(
        all
            .sort((a, b) => parsePeriod(a).getTime() - parsePeriod(b).getTime())
            .slice(-MAX_MONTHS)
    );
    return {
        entries: entries
            .map((e) => ({
                ...e,
                timeline: e.timeline.filter((t) => keep.has(t.period)),
            }))
            .filter((e) => e.timeline.length > 0),
        trimmed: true,
    };
}

const LATEST_NOTE = ` Showing your latest ${MAX_MONTHS} months. Pick a range above, or switch to yearly, to see more.`;

/** True when a monthly chart should open on the latest 24 months. */
function useMonthCap(interval: Interval) {
    const { scope } = useScope();
    return interval === "monthly" && !scope.from && !scope.to;
}

/** Axis ticks that stay readable at any granularity. */
function tickFor(period: string, interval: Interval, count: number): string {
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

function useDefaultInterval(): "monthly" | "yearly" {
    const { scope } = useScope();
    const span = useDataSpan();
    return scopeDays(scope, span.data?.first) <= 2 * 366 ? "monthly" : "yearly";
}

export function TrendsPage() {
    const initial = useDefaultInterval();
    return (
        <div className="flex flex-col gap-6">
            <h1 className="display text-5xl">Trends</h1>
            <RankChanges initial={initial} />
            <TimeListened initial={initial} />
            <Variety initial={initial} />
        </div>
    );
}

function RankChanges({ initial }: { initial: "monthly" | "yearly" }) {
    const [entity, setEntity] = useState<Entity>("artists");
    const [interval, setPeriod] = useState(initial);
    const bump = useBump(interval);
    const cap = useMonthCap(interval);
    const { entries, trimmed } = latestBumpMonths(
        (entity === "artists"
            ? bump.data?.top_artists
            : bump.data?.top_tracks) ?? [],
        cap
    );
    const periods = new Set(
        entries.flatMap((e) => e.timeline.map((t) => t.period))
    );
    const unit = interval === "yearly" ? "year" : "month";

    return (
        <ChartCard
            title="Your top 10, over time"
            subtitle={`Rank each ${unit}. A gap means it dropped out of the top 10.${trimmed ? LATEST_NOTE : ""}`}
            actions={
                <>
                    <Segmented
                        size="sm"
                        label="Show"
                        value={entity}
                        onChange={setEntity}
                        options={[
                            { value: "artists", label: "Artists" },
                            { value: "tracks", label: "Tracks" },
                        ]}
                    />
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
                </>
            }
            table={
                entries.length > 0 && (
                    <DataTable
                        head={[
                            "Name",
                            "Best rank",
                            `${unit[0].toUpperCase() + unit.slice(1)}s in top 10`,
                        ]}
                        rows={[...entries]
                            .sort(
                                (a, b) => b.timeline.length - a.timeline.length
                            )
                            .map((e) => [
                                e.name,
                                `#${Math.min(...e.timeline.map((t) => t.rank))}`,
                                e.timeline.length,
                            ])}
                    />
                )
            }
        >
            {/* Below md the chart is too narrow for its end labels and ten
                lines get tangled; say so rather than pretend. */}
            <p className="bg-raised text-ink-2 mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-xs md:hidden">
                <Monitor className="size-4 shrink-0" aria-hidden />
                This one’s easier to read on a bigger screen. Tap a line to pick
                it out, or use the table below.
            </p>
            <QueryState
                isPending={bump.isPending}
                error={bump.error}
                isEmpty={periods.size < 2}
                emptyText={
                    entries.length
                        ? `Only one ${unit} in this range. Widen the range or switch to monthly to see movement.`
                        : undefined
                }
                skeleton={<div className="skeleton h-[340px]" />}
            >
                <BumpChart entries={entries} interval={interval} />
            </QueryState>
        </ChartCard>
    );
}

function TimeListened({ initial }: { initial: Interval }) {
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

function Variety({ initial }: { initial: "monthly" | "yearly" }) {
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
