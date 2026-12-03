import { Link } from "@tanstack/react-router";

import { Artwork } from "@/components/Artwork";
import { DetailRow, type Details } from "@/components/DetailRow";
import { QueryState } from "@/components/QueryState";
import { RankRow, RankRowSkeleton } from "@/components/RankRow";
import { ShareSummaryButton } from "@/components/ShareStory";
import { Card } from "@/components/ui";
import { ChartCard } from "@/charts/ChartCard";
import { TimeSeriesChart } from "@/charts/TimeSeriesChart";
import { YearRecord } from "@/charts/YearRecord";
import { localClockGrid, peakOf } from "@/lib/clock";
import {
    WEEKDAYS,
    fmtCompact,
    fmtDuration,
    fmtHour,
    fmtNumber,
    fmtPeriod,
    msToHours,
    parsePeriod,
    plural,
} from "@/lib/format";
import {
    useArtwork,
    useClock,
    useDataSpan,
    useListeningTime,
    useStreaks,
    useSummary,
} from "@/lib/queries";
import {
    scopeDays,
    scopeLabel,
    scopeYear,
    useScope,
    yearScope,
} from "@/lib/scope";
import type { Interval, MetaInfo, ScoredEntry } from "@/lib/types";
import { useIsTouch } from "@/lib/useMediaQuery";

export function OverviewPage() {
    const summary = useSummary(5);

    return (
        <QueryState
            isPending={summary.isPending}
            error={summary.error}
            isEmpty={summary.data?.total_tracks_count === 0}
            skeleton={<OverviewSkeleton />}
        >
            {summary.data && (
                <div className="flex flex-col gap-8">
                    <Hero
                        totalMs={summary.data.total_time_listening}
                        tracks={summary.data.total_tracks_count}
                        artists={summary.data.total_artists_count}
                    />
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                        <TopArtists entries={summary.data.top_artists ?? []} />
                        <TopTracks entries={summary.data.top_tracks ?? []} />
                    </div>
                    <OverTime />
                </div>
            )}
        </QueryState>
    );
}

/** The headline sentence and a few facts on the left; your years as a
 *  record on the right. Clicking a groove scopes everything to that year. */
function Hero({
    totalMs,
    tracks,
    artists,
}: {
    totalMs: number;
    tracks: number;
    artists: number;
}) {
    const { scope, setScope } = useScope();
    const span = useDataSpan();
    const year = scopeYear(scope);
    const hours = msToHours(totalMs);
    const touch = useIsTouch();

    return (
        <section className="animate-rise grid grid-cols-1 items-center gap-8 pt-2 md:grid-cols-[minmax(0,1fr)_auto] md:gap-12">
            <div>
                <div className="flex items-center justify-between gap-4">
                    <p className="text-ink-3 text-sm">{scopeLabel(scope)}</p>
                    <ShareSummaryButton />
                </div>
                <h1 className="display mt-2 text-5xl sm:text-6xl lg:text-7xl">
                    {fmtNumber(hours)} hours of music
                </h1>
                <p className="text-ink-2 mt-4 max-w-xl text-lg">
                    That’s {fmtNumber(hours / 24)} days, across{" "}
                    {plural(tracks, "track")} by {plural(artists, "artist")}.
                </p>
                <HeroStats totalMs={totalMs} />
            </div>
            {span.data && span.data.years.length > 0 && (
                <div className="w-64 justify-self-center sm:w-72 md:w-80">
                    <YearRecord
                        years={span.data.years}
                        selected={year}
                        onSelect={(y) =>
                            setScope(y === year ? {} : yearScope(y), true)
                        }
                        caption={{
                            title: `${span.data.years.length} years`,
                            sub: touch ? "Tap a groove" : "Click a groove",
                        }}
                    />
                </div>
            )}
        </section>
    );
}

function HeroStats({ totalMs }: { totalMs: number }) {
    const streaks = useStreaks();
    const clock = useClock();
    const peak = clock.data ? peakOf(localClockGrid(clock.data)) : null;
    const s = streaks.data;

    const stats = [
        {
            label: "Days with music",
            value: s ? fmtNumber(s.totalActiveDays) : null,
        },
        {
            label: "Longest streak",
            value: s ? plural(s.longestStreak, "day") : null,
        },
        {
            label: "On a day you listen",
            value:
                s && s.totalActiveDays
                    ? fmtDuration(totalMs / s.totalActiveDays)
                    : null,
        },
        {
            label: "Busiest time",
            value:
                peak && peak.cell.ms > 0
                    ? `${WEEKDAYS[peak.peakDay]}s, ${fmtHour(peak.peakHour)}`
                    : null,
        },
    ];

    return (
        <dl className="border-line mt-8 grid grid-cols-2 gap-x-8 gap-y-4 border-t pt-6 sm:grid-cols-4">
            {stats.map((t) => (
                <div key={t.label}>
                    <dt className="text-ink-3 text-sm">{t.label}</dt>
                    <dd className="mt-1 text-xl font-semibold tracking-tight">
                        {t.value ?? (
                            <span className="skeleton block h-6 w-20" />
                        )}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function SeeAll({ tab }: { tab: "artists" | "tracks" }) {
    return (
        <Link
            to="/you/top"
            search={(prev) => ({ ...prev, tab })}
            className="text-ink-2 hover:text-ink inline-flex items-center gap-1 text-sm font-medium"
        >
            See all
        </Link>
    );
}

/** The popover behind an Overview row: the basics, plus the way into the
 *  focus page. */
function rowDetails(
    e: ScoredEntry,
    kind: "artist" | "track",
    rank: number,
    meta?: MetaInfo
): Details {
    return {
        title: kind === "track" ? e.TrackName || e.Name : e.Name,
        subtitle: kind === "track" ? e.ArtistName : undefined,
        kind,
        image: meta?.ImageURL,
        href: meta?.ItemURL,
        insights: {
            artist: e.ArtistName || e.Name,
            track: kind === "track" ? e.TrackName : undefined,
        },
        stats: [
            { label: "Rank in range", value: `#${fmtNumber(rank)}` },
            { label: "Plays in range", value: fmtNumber(e.Count) },
            { label: "Time in range", value: fmtDuration(e.TotalMs) },
        ],
    };
}

function TopArtists({ entries }: { entries: ScoredEntry[] }) {
    const { sortBy } = useScope();
    const art = useArtwork("artists", entries);
    const [first, ...rest] = entries;
    if (!first) return null;
    const max = sortBy === "time" ? first.TotalMs : first.Count;

    return (
        <Card>
            <header className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight">
                    Top artists
                </h2>
                <SeeAll tab="artists" />
            </header>
            {/* #1 gets the spotlight. It opens the same popover as the
                rows, so you can read the numbers before going further. */}
            <ul className="mb-3">
                <DetailRow
                    className="bg-raised/60 flex items-center gap-5 rounded-xl p-4"
                    details={rowDetails(first, "artist", 1, art.data?.[0])}
                >
                    <Artwork
                        src={art.data?.[0]?.ImageURL}
                        kind="artist"
                        className="size-24 sm:size-28"
                        alt=""
                    />
                    <div className="min-w-0">
                        <p className="text-ink-3 text-sm">Your number one</p>
                        <p className="display mt-1 truncate text-3xl sm:text-4xl">
                            {first.Name}
                        </p>
                        <p className="text-ink-2 mt-2 text-sm">
                            {plural(first.Count, "play")},{" "}
                            {fmtDuration(first.TotalMs)}
                        </p>
                    </div>
                </DetailRow>
            </ul>
            <ul className="flex flex-col">
                {rest.map((e, i) => (
                    <RankRow
                        key={e.Name}
                        compact
                        rank={i + 2}
                        kind="artist"
                        name={e.Name}
                        count={e.Count}
                        totalMs={e.TotalMs}
                        sortBy={sortBy}
                        max={max}
                        image={art.data?.[i + 1]?.ImageURL}
                        details={rowDetails(
                            e,
                            "artist",
                            i + 2,
                            art.data?.[i + 1]
                        )}
                    />
                ))}
            </ul>
        </Card>
    );
}

function TopTracks({ entries }: { entries: ScoredEntry[] }) {
    const { sortBy } = useScope();
    const art = useArtwork("tracks", entries);
    const max = entries[0]
        ? sortBy === "time"
            ? entries[0].TotalMs
            : entries[0].Count
        : 1;
    return (
        <Card>
            <header className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight">
                    Top tracks
                </h2>
                <SeeAll tab="tracks" />
            </header>
            <ul className="flex flex-col">
                {entries.map((e, i) => (
                    <RankRow
                        key={e.URI + e.Name}
                        rank={i + 1}
                        kind="track"
                        name={e.TrackName || e.Name}
                        sub={e.ArtistName}
                        count={e.Count}
                        totalMs={e.TotalMs}
                        sortBy={sortBy}
                        max={max}
                        image={art.data?.[i]?.ImageURL}
                        details={rowDetails(e, "track", i + 1, art.data?.[i])}
                    />
                ))}
            </ul>
        </Card>
    );
}

/** Pick a granularity that gives a readable number of points. */
function autoInterval(days: number): Interval {
    if (days <= 92) return "daily";
    return "monthly";
}

function OverTime() {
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

function OverviewSkeleton() {
    return (
        <div className="flex flex-col gap-6 py-4">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-32 w-2/3" />
            <div className="skeleton h-12 w-full" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                <RankRowSkeleton />
                <RankRowSkeleton />
            </div>
        </div>
    );
}
