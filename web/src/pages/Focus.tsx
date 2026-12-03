import { useState, type ReactNode } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";

import { Artwork } from "@/components/Artwork";
import { FocusLink } from "@/components/FocusLink";
import { FocusSearch } from "@/components/FocusSearch";
import { QueryState } from "@/components/QueryState";
import { RankRow } from "@/components/RankRow";
import { rowButtonClass } from "@/components/sheetStyles";
import { Card, Segmented } from "@/components/ui";
import { ChartCard, DataTable } from "@/charts/ChartCard";
import { CalendarHeatmap, WeekHeatmap } from "@/charts/Heatmaps";
import { TimeSeriesChart } from "@/charts/TimeSeriesChart";
import { hourLift, localClockGrid, peakOf } from "@/lib/clock";
import { cx } from "@/lib/cx";
import {
    WEEKDAYS,
    fmtCompact,
    fmtDay,
    fmtDuration,
    fmtHour,
    fmtListen,
    fmtNumber,
    fmtPeriod,
    isoDay,
    msToHours,
    parseDay,
    parsePeriod,
    plural,
} from "@/lib/format";
import { useArtwork, useClock, useFocus } from "@/lib/queries";
import { scopeLabel, scopePhrase, useScope } from "@/lib/scope";
import type { FocusResponse, ScoredEntry } from "@/lib/types";

const pct = (x: number) =>
    x >= 0.1 || x === 0
        ? `${Math.round(x * 100)}%`
        : `${(x * 100).toFixed(1)}%`;

export function FocusPage() {
    const { artist, track } = useSearch({ from: "/you/focus" });
    return (
        <div className="flex flex-col gap-6">
            <FocusSearch />
            {artist ? (
                // Keyed so switching from one artist to another starts fresh
                // (year pickers and toggles reset) instead of carrying state
                // across.
                <Focus
                    key={artist + "|" + (track ?? "")}
                    artist={artist}
                    track={track}
                />
            ) : (
                <Card className="p-8 text-center">
                    <p className="text-ink-2">
                        Search for an artist or track above, or pick one from{" "}
                        <Link
                            to="/you/top"
                            search={true}
                            className="text-ink font-semibold underline underline-offset-2"
                        >
                            your top lists
                        </Link>
                        .
                    </p>
                </Card>
            )}
        </div>
    );
}

function Focus({ artist, track }: { artist: string; track?: string }) {
    const res = useFocus(artist, track);
    const f = res.data;

    return (
        <div className="flex flex-col gap-6">
            <Header artist={artist} track={track} f={f} />
            <QueryState
                isPending={res.isPending}
                error={res.error}
                isEmpty={false}
                skeleton={<FocusSkeleton />}
            >
                {f && (
                    <>
                        <Tiles f={f} />
                        {f.range.plays === 0 ? (
                            <NotInRange f={f} />
                        ) : (
                            <>
                                <OverTime f={f} />
                                <When f={f} />
                                <Days f={f} />
                                {f.kind === "artist" && (
                                    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                                        <TopTracks f={f} />
                                        <Albums f={f} />
                                    </div>
                                )}
                            </>
                        )}
                        <YearRanks f={f} />
                    </>
                )}
            </QueryState>
        </div>
    );
}

/* -------------------------------------------------------------- header -- */

function Header({
    artist,
    track,
    f,
}: {
    artist: string;
    track?: string;
    f?: FocusResponse;
}) {
    const { scope } = useScope();
    const kind = track ? "track" : "artist";
    // The image endpoint finds an artist's picture through one of their
    // tracks, so both kinds need the representative URI first.
    const entry: ScoredEntry[] = f
        ? [
              {
                  Name: track ? `${track} - ${artist}` : artist,
                  TrackName: track ?? "",
                  ArtistName: artist,
                  TotalMs: f.allTime.totalMs,
                  Count: f.allTime.plays,
                  URI: f.uri,
              },
          ]
        : [];
    const art = useArtwork(track ? "tracks" : "artists", entry);
    const meta = art.data?.[0];

    return (
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end">
            <Artwork
                src={meta?.ImageURL}
                kind={kind}
                className="size-28 sm:size-36"
            />
            <div className="min-w-0 flex-1">
                <p className="text-ink-3 text-sm">
                    {track ? "Track" : "Artist"} · {scopeLabel(scope)}
                </p>
                <h1 className="display mt-2 text-4xl break-words sm:text-5xl">
                    {track ?? artist}
                </h1>
                {track && (
                    <p className="text-ink-2 mt-2">
                        by{" "}
                        <FocusLink
                            artist={artist}
                            className="text-ink font-semibold underline-offset-2 hover:underline"
                        >
                            {artist}
                        </FocusLink>
                    </p>
                )}
            </div>
            {meta?.ItemURL && (
                <a
                    href={meta.ItemURL}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-raised hover:text-accent-ink inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg px-4 text-sm font-semibold sm:self-end"
                >
                    Open in Spotify
                    <ExternalLink className="size-4" aria-hidden />
                </a>
            )}
        </header>
    );
}

/* --------------------------------------------------------------- tiles -- */

function Tile({
    label,
    value,
    note,
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
}) {
    return (
        <Card className="p-5">
            <p className="text-ink-3 text-sm">{label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                {value}
            </p>
            {note && <p className="text-ink-3 mt-1 text-xs">{note}</p>}
        </Card>
    );
}

function Tiles({ f }: { f: FocusResponse }) {
    const { sortBy } = useScope();
    const what = f.kind === "artist" ? "artists" : "tracks";

    return (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile
                label="Plays"
                value={fmtNumber(f.range.plays)}
                note={`${fmtNumber(f.allTime.plays)} all time`}
            />
            <Tile
                label="Time listened"
                value={fmtListen(f.range.totalMs)}
                note={`${fmtDuration(f.allTime.totalMs)} all time`}
            />
            <Tile
                label="Of your listening"
                value={pct(f.range.share)}
                note="of all the time you spent listening"
            />
            <Tile
                label="Rank"
                value={f.range.rank ? `#${fmtNumber(f.range.rank)}` : "—"}
                note={`of ${fmtNumber(f.range.of)} ${what}, by ${sortBy === "time" ? "time" : "plays"}`}
            />
            {f.first && (
                <Tile
                    label="First played"
                    value={fmtDay(parseDay(f.first.day))}
                    note={f.kind === "artist" ? f.first.track : undefined}
                />
            )}
            {f.last && (
                <Tile
                    label="Last played"
                    value={fmtDay(parseDay(f.last.day))}
                    note={f.kind === "artist" ? f.last.track : undefined}
                />
            )}
            {f.biggestDay && (
                <Tile
                    label="Biggest day"
                    value={plural(f.biggestDay.plays, "play")}
                    note={fmtDay(parseDay(f.biggestDay.day))}
                />
            )}
            <Tile
                label="Longest streak"
                value={plural(f.streaks.longestStreak, "day")}
                note={`${plural(f.streaks.totalActiveDays, "day")} with ${f.kind === "artist" ? "them" : "it"}`}
            />
        </div>
    );
}

function NotInRange({ f }: { f: FocusResponse }) {
    const { scope } = useScope();
    const name = f.track ?? f.artist;
    return (
        <Card className="p-6">
            <p className="text-ink-2">
                You didn’t play {name} {scopePhrase(scope) ?? "in this range"}.
                {f.last &&
                    ` The last time was ${fmtDay(parseDay(f.last.day))}.`}{" "}
                Widen the range above to see more.
            </p>
        </Card>
    );
}

/* ----------------------------------------------------------- over time -- */

function OverTime({ f }: { f: FocusResponse }) {
    const [mode, setMode] = useState<"time" | "share">("time");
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
            value: mode === "time" ? msToHours(m.totalMs) : m.share * 100,
        };
    });
    const peak = f.months.reduce((a, b) => (b.totalMs > a.totalMs ? b : a));

    return (
        <ChartCard
            title="Over time"
            subtitle={
                <>
                    Their biggest month was{" "}
                    <strong className="text-ink-2 font-semibold">
                        {fmtPeriod(peak.period, "monthly")}
                    </strong>{" "}
                    ({fmtDuration(peak.totalMs)}, {pct(peak.share)} of that
                    month).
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
                        { value: "share", label: "% of month" },
                    ]}
                />
            }
            table={
                <DataTable
                    head={["Month", "Listened", "% of month"]}
                    rows={f.months.map((m) => [
                        fmtPeriod(m.period, "monthly"),
                        fmtDuration(m.totalMs),
                        pct(m.share),
                    ])}
                />
            }
        >
            <TimeSeriesChart
                data={data}
                valueLabel={mode === "time" ? "Listened" : "Of the month"}
                formatValue={(v) =>
                    mode === "time" ? fmtDuration(v * 3_600_000) : pct(v / 100)
                }
                formatAxis={
                    mode === "share" ? (v) => `${fmtCompact(v)}%` : undefined
                }
                ariaLabel={
                    mode === "time"
                        ? "Hours listened per month"
                        : "Percent of each month's listening"
                }
            />
        </ChartCard>
    );
}

/* ---------------------------------------------------------------- when -- */

function When({ f }: { f: FocusResponse }) {
    // Your overall clock over the same range is the baseline: the
    // interesting part is how this one differs from your usual day.
    const all = useClock();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const grid = localClockGrid(f.clock ?? []);
    const peak = peakOf(grid);
    const lift = all.data ? hourLift(grid, localClockGrid(all.data)) : null;
    if (peak.cell.ms === 0) return null;
    const name = f.kind === "artist" ? "them" : "it";

    return (
        <ChartCard
            title={`When you play ${name}`}
            subtitle={`By day and hour, in your time zone (${tz}).`}
        >
            <p className="text-ink-2 mb-5 text-sm">
                You play {name} most on{" "}
                <strong className="text-ink font-semibold">
                    {WEEKDAYS[peak.peakDay]}s
                </strong>{" "}
                and around{" "}
                <strong className="text-ink font-semibold">
                    {fmtHour(peak.peakHour)}
                </strong>
                .
                {lift && (
                    <>
                        {" "}
                        <strong className="text-ink font-semibold">
                            {fmtHour(lift.hour)}
                        </strong>{" "}
                        stands out: that hour holds {lift.lift.toFixed(1)}× more
                        of {f.kind === "artist" ? "their" : "its"} listening
                        than it does of yours overall.
                    </>
                )}
            </p>
            <WeekHeatmap grid={grid} />
        </ChartCard>
    );
}

/* ---------------------------------------------------------------- days -- */

function Days({ f }: { f: FocusResponse }) {
    const navigate = useNavigate();
    const cal = f.streaks.calendar ?? [];
    const days = new Map(cal.map((c) => [c.day, c.value]));
    const years = [...new Set(cal.map((c) => Number(c.day.slice(0, 4))))].sort(
        (a, b) => b - a
    );
    const [picked, setPicked] = useState<number | null>(null);
    const year = picked !== null && years.includes(picked) ? picked : years[0];
    if (!year) return null;
    const inYear = cal.filter((c) => c.day.startsWith(String(year))).length;

    return (
        <ChartCard
            title="Every day"
            subtitle={`${plural(inYear, "day")} with ${f.kind === "artist" ? "them" : "it"} in ${year} · longest run ${plural(f.streaks.longestStreak, "day")}`}
            actions={
                years.length > 1 && (
                    <div className="max-w-full overflow-x-auto">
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
            <CalendarHeatmap
                days={days}
                year={year}
                onSelect={(d) =>
                    navigate({
                        to: "/you/on-this-day",
                        search: (prev) => ({
                            from: prev.from,
                            to: prev.to,
                            by: prev.by,
                            day: isoDay(d).slice(5),
                            year: d.getFullYear(),
                        }),
                    })
                }
            />
        </ChartCard>
    );
}

/* -------------------------------------------------------- artist lists -- */

function TopTracks({ f }: { f: FocusResponse }) {
    const { sortBy } = useScope();
    const tracks = f.topTracks ?? [];
    const art = useArtwork("tracks", tracks);
    const max = tracks[0]
        ? sortBy === "time"
            ? tracks[0].TotalMs
            : tracks[0].Count
        : 1;
    if (!tracks.length) return null;

    return (
        <Card>
            <h2 className="mb-4 text-lg font-semibold tracking-tight">
                Top tracks
            </h2>
            <ul className="flex flex-col">
                {tracks.map((t, i) => (
                    <RankRow
                        key={t.Name}
                        compact
                        rank={i + 1}
                        kind="track"
                        name={t.TrackName}
                        count={t.Count}
                        totalMs={t.TotalMs}
                        sortBy={sortBy}
                        max={max}
                        image={art.data?.[i]?.ImageURL}
                        details={{
                            title: t.TrackName,
                            subtitle: f.artist,
                            kind: "track",
                            image: art.data?.[i]?.ImageURL,
                            href: art.data?.[i]?.ItemURL,
                            insights: {
                                artist: f.artist,
                                track: t.TrackName,
                            },
                            stats: [
                                { label: "Plays", value: fmtNumber(t.Count) },
                                {
                                    label: "Time",
                                    value: fmtDuration(t.TotalMs),
                                },
                                {
                                    label: `Of your ${f.artist} plays`,
                                    value: pct(
                                        f.range.plays
                                            ? t.Count / f.range.plays
                                            : 0
                                    ),
                                },
                            ],
                        }}
                    />
                ))}
            </ul>
        </Card>
    );
}

function Albums({ f }: { f: FocusResponse }) {
    const albums = (f.albums ?? []).slice(0, 8);
    // Each album carries one of its tracks; a track's image is its album
    // cover, so the track lookup doubles as album art.
    const art = useArtwork(
        "tracks",
        albums.map((a) => ({
            Name: a.name,
            TrackName: "",
            ArtistName: f.artist,
            TotalMs: a.totalMs,
            Count: a.plays,
            URI: a.uri,
        }))
    );
    if (!albums.length) return null;
    const max = albums[0].plays || 1;

    return (
        <Card>
            <h2 className="mb-4 text-lg font-semibold tracking-tight">
                Albums
            </h2>
            <ul className="flex flex-col gap-1">
                {albums.map((a, i) => (
                    <li key={a.name}>
                        <AlbumRow
                            name={a.name}
                            plays={a.plays}
                            width={Math.max(2, (a.plays / max) * 100)}
                            top={i === 0}
                            image={art.data?.[i]?.ImageURL}
                            href={art.data?.[i]?.AlbumURL}
                        />
                    </li>
                ))}
            </ul>
        </Card>
    );
}

/** One album: cover, name, plays and a bar against the top album. With a
 *  Spotify link the whole row opens the album, like Discovery's track rows. */
function AlbumRow({
    name,
    plays,
    width,
    top,
    image,
    href,
}: {
    name: string;
    plays: number;
    /** Bar width, in percent. */
    width: number;
    top: boolean;
    image?: string;
    href?: string;
}) {
    const label = name || "Unknown album";
    const content = (
        <>
            <Artwork src={image} kind="track" className="size-11 shrink-0" />
            <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-medium">{label}</span>
                        {href && (
                            <ExternalLink
                                className="text-ink-3 group-hover:text-accent-ink size-3.5 shrink-0 opacity-50 transition group-hover:opacity-100"
                                aria-hidden
                            />
                        )}
                    </span>
                    <span className="tnum text-ink-3 shrink-0 text-xs">
                        {plural(plays, "play")}
                    </span>
                </div>
                <div
                    className="bg-raised mt-1.5 h-1 overflow-hidden rounded-full"
                    aria-hidden
                >
                    <div
                        className={cx(
                            "h-full rounded-full",
                            top ? "bg-accent" : "bg-axis"
                        )}
                        style={{ width: `${width}%` }}
                    />
                </div>
            </div>
        </>
    );
    const row = "-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5";

    if (!href) return <div className={row}>{content}</div>;
    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${label} in Spotify`}
            className={cx("group", rowButtonClass, row)}
        >
            {content}
        </a>
    );
}

/* ---------------------------------------------------------- year ranks -- */

function YearRanks({ f }: { f: FocusResponse }) {
    const { sortBy } = useScope();
    const ranks = f.yearRanks ?? [];
    if (ranks.length < 2) return null;
    const best = ranks.reduce((a, b) => (b.rank < a.rank ? b : a));

    return (
        <ChartCard
            title="Year by year"
            subtitle={
                <>
                    Where {f.kind === "artist" ? "they" : "it"} ranked among
                    your {f.kind === "artist" ? "artists" : "tracks"} each year,
                    by {sortBy === "time" ? "time" : "plays"}. Highest:{" "}
                    <strong className="text-ink-2 font-semibold">
                        #{fmtNumber(best.rank)} in {best.year}
                    </strong>
                    .
                </>
            }
        >
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
                {ranks.map((r) => (
                    <li
                        key={r.year}
                        className={cx(
                            "rounded-xl p-3 ring-1",
                            r === best
                                ? "bg-accent/10 ring-accent/40"
                                : "ring-line"
                        )}
                    >
                        <p className="text-ink-3 text-xs">{r.year}</p>
                        <p className="tnum mt-0.5 text-xl font-semibold">
                            #{fmtNumber(r.rank)}
                        </p>
                        <p className="tnum text-ink-3 text-xs">
                            {plural(r.plays, "play")}
                        </p>
                    </li>
                ))}
            </ol>
        </ChartCard>
    );
}

function FocusSkeleton() {
    return (
        <div className="flex flex-col gap-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="skeleton h-28 rounded-2xl" />
                ))}
            </div>
            <div className="skeleton h-72 rounded-2xl" />
            <div className="skeleton h-64 rounded-2xl" />
        </div>
    );
}
