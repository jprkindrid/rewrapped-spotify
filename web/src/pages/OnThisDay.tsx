import { useEffect, useId, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    X,
} from "lucide-react";

import { QueryState } from "@/components/QueryState";
import { DayCalendar } from "@/components/RangeCalendar";
import { RankRow } from "@/components/RankRow";
import { StoryShareButton } from "@/components/ShareStory";
import { sheetClass } from "@/components/sheetStyles";
import { Button, Card, Notice } from "@/components/ui";
import { cx } from "@/lib/cx";
import { fmtDay, fmtDuration, fmtNumber, plural } from "@/lib/format";
import { useArtwork, useListenedDays, useOnThisDay } from "@/lib/queries";
import { spotifyUrl } from "@/lib/spotify";
import type { StoryCardData } from "@/lib/storyCard";
import type { OnThisDayYear, ScoredEntry } from "@/lib/types";

/** Rows each list shows before "Show all". */
const PREVIEW = 5;
/** Rows per artwork request once expanded, as on the Top page. */
const CHUNK = 25;

/* Days are "MM-DD" keys. Date math runs in 2000, a leap year, so Feb 29
   exists and stepping past Dec 31 wraps to Jan 1 (only MM-DD is kept). */

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function dateOf(key: string, year = 2000) {
    const [m, d] = key.split("-").map(Number);
    return new Date(year, m - 1, d);
}
function shift(key: string, days: number) {
    const d = dateOf(key);
    d.setDate(d.getDate() + days);
    return keyOf(d);
}

const longDay = new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
});
const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
});
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "long" });

/** "15:04" from the server, in the user's own clock style. */
function fmtClock(hhmm: string) {
    const [h, m] = hhmm.split(":").map(Number);
    return timeFmt.format(new Date(2000, 0, 1, h, m));
}

/** The big date heading, as a button that opens a calendar. The sheet sits
 *  next to the <h1>, not in it: a heading may only hold inline content. */
function DayHeading({
    day,
    label,
    onPick,
}: {
    day: string;
    label: string;
    onPick: (day: string) => void;
}) {
    const id = useId();
    const sheet = useRef<HTMLDivElement>(null);
    const listened = useListenedDays();

    return (
        <>
            <h1 className="display mt-2 text-4xl sm:text-6xl lg:text-7xl">
                <button
                    type="button"
                    popoverTarget={id}
                    aria-label={`${label}. Choose a day`}
                    className="hover:text-accent-ink focus-visible:outline-accent inline-flex cursor-pointer items-center gap-3 rounded-lg text-left transition-colors focus-visible:outline-2"
                >
                    {label}
                    <ChevronDown
                        className="text-ink-3 size-8 shrink-0 sm:size-10"
                        aria-hidden
                    />
                </button>
            </h1>
            <div
                ref={sheet}
                id={id}
                popover="auto"
                role="dialog"
                aria-label="Choose a day"
                className={cx(sheetClass, "p-4 sm:max-w-fit sm:p-5")}
            >
                <div className="mb-3 flex items-center justify-between gap-6">
                    <h2 className="font-semibold">Choose a day</h2>
                    <button
                        type="button"
                        popoverTarget={id}
                        popoverTargetAction="hide"
                        aria-label="Close"
                        className="text-ink-3 hover:bg-raised hover:text-ink -m-2 grid size-10 cursor-pointer place-items-center rounded-md sm:-m-1 sm:size-8"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                </div>
                <div className="flex justify-center">
                    <DayCalendar
                        // Remount on change so the calendar opens on the
                        // picked day's month.
                        key={day}
                        selected={dateOf(day)}
                        onSelect={(d) => {
                            onPick(keyOf(d));
                            sheet.current?.hidePopover();
                        }}
                        marked={
                            listened.data
                                ? (d) => listened.data.has(keyOf(d))
                                : undefined
                        }
                    />
                </div>
                <p className="text-ink-3 mt-3 flex items-center gap-2 text-xs">
                    <span className="bg-accent size-1.5 rounded-full" />
                    You listened on this day in at least one year
                </p>
            </div>
        </>
    );
}

export function OnThisDayPage() {
    const search = useSearch({ from: "/you/on-this-day" });
    const navigate = useNavigate({ from: "/you/on-this-day" });
    const today = keyOf(new Date());
    const day = search.day ?? today;
    const years = useOnThisDay(day);
    const label = longDay.format(dateOf(day));

    // Today is the default, so it stays out of the URL. Moving to another
    // day drops ?year, which only means something for the day you came in on.
    const setDay = (next: string) =>
        navigate({
            search: (prev) => ({
                ...prev,
                day: next === today ? undefined : next,
                year: undefined,
            }),
            replace: true,
            resetScroll: false,
        });

    const count = years.data?.length ?? 0;
    const target = search.year;
    const targetMissing =
        target !== undefined &&
        count > 0 &&
        !years.data?.some((y) => y.year === target);

    return (
        <div className="flex flex-col gap-8">
            <section className="animate-rise flex flex-col gap-5 pt-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-ink-3 text-sm">On this day</p>
                    <DayHeading day={day} label={label} onPick={setDay} />
                    <p className="text-ink-2 mt-4 text-lg">
                        {years.data === undefined
                            ? " "
                            : count === 0
                              ? "No listening on this date yet."
                              : `You listened on this date in ${plural(count, "year")}.`}
                    </p>
                </div>
                <div className="flex items-center justify-center gap-2 sm:justify-start">
                    <Button
                        size="sm"
                        aria-label="Previous day"
                        onClick={() => setDay(shift(day, -1))}
                    >
                        <ChevronLeft className="size-4" aria-hidden />
                    </Button>
                    {day !== today && (
                        <Button size="sm" onClick={() => setDay(today)}>
                            Today
                        </Button>
                    )}
                    <Button
                        size="sm"
                        aria-label="Next day"
                        onClick={() => setDay(shift(day, 1))}
                    >
                        <ChevronRight className="size-4" aria-hidden />
                    </Button>
                </div>
            </section>

            <QueryState
                isPending={years.isPending}
                error={years.error}
                isEmpty={count === 0}
                emptyText={`Nothing on ${label} in your history. Try another day.`}
                skeleton={<YearsSkeleton />}
            >
                <div className="flex flex-col gap-6">
                    {targetMissing && (
                        <Notice tone="info">
                            You didn’t listen on {fmtDay(dateOf(day, target))}.
                            Here’s that date in other years.
                        </Notice>
                    )}
                    {years.data?.map((y) => (
                        <YearCard
                            key={y.year}
                            entry={y}
                            day={day}
                            target={y.year === target}
                        />
                    ))}
                </div>
            </QueryState>
        </div>
    );
}

function YearCard({
    entry,
    day,
    target,
}: {
    entry: OnThisDayYear;
    day: string;
    /** The year you came in for (from Habits): scroll to it and flash it. */
    target: boolean;
}) {
    const ref = useRef<HTMLElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!target || !el) return;
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({
            behavior: still ? "auto" : "smooth",
            block: "start",
        });
        // A one-off outline pulse. The Web Animations API needs no state or
        // keyframes in CSS; it reads the accent token at run time.
        const accent = getComputedStyle(el).getPropertyValue("--accent");
        el.animate(
            [
                { outlineColor: accent },
                { outlineColor: accent, offset: 0.6 },
                { outlineColor: "transparent" },
            ],
            { duration: 2000, easing: "ease-out" }
        );
    }, [target, day]);

    // Same query as the artist list's first rows, so it's fetched once.
    const artistArt = useArtwork("artists", entry.artists.slice(0, PREVIEW));
    const date = dateOf(day, entry.year);
    const ago = new Date().getFullYear() - entry.year;
    const { first } = entry;

    const card: StoryCardData | null = artistArt.isPending
        ? null
        : {
              scope: fmtDay(date),
              topArtist: entry.artists[0]?.Name ?? "",
              topArtists: entry.artists.slice(0, PREVIEW).map((e) => e.Name),
              topTracks: entry.tracks
                  .slice(0, PREVIEW)
                  .map((e) => e.TrackName || e.Name),
              stats: [
                  {
                      label: "Minutes listened",
                      value: fmtNumber(entry.totalMs / 60_000),
                  },
                  { label: "Songs played", value: fmtNumber(entry.plays) },
              ],
          };

    return (
        <Card
            ref={ref}
            // scroll-mt clears the sticky section nav when scrolled to.
            className="animate-rise scroll-mt-24 outline-2 outline-offset-4 outline-transparent"
        >
            <header className="flex items-start justify-between gap-4">
                <div>
                    <h2 className="display text-4xl sm:text-5xl">
                        {entry.year}
                    </h2>
                    <p className="text-ink-3 mt-2 text-sm">
                        <span className="text-ink-2 font-medium">
                            {weekdayFmt.format(date)}
                        </span>
                        {" · "}
                        {ago <= 0 ? "This year" : `${plural(ago, "year")} ago`}
                        {" · "}
                        {fmtDuration(entry.totalMs)}
                        {" · "}
                        {plural(entry.plays, "play")}
                    </p>
                </div>
                <StoryShareButton
                    title={`Share ${fmtDay(date)}`}
                    filename={`rewrapped-${entry.year}-${day}.png`}
                    card={card}
                    imageURL={artistArt.data?.[0]?.ImageURL}
                />
            </header>

            {first.trackName && (
                <p className="text-ink-2 mt-4 text-sm">
                    Your day started at {fmtClock(first.time)} with{" "}
                    <FirstTrack name={first.trackName} uri={first.uri} /> by{" "}
                    {first.artistName}.
                </p>
            )}

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                <RankList
                    // Reset "Show all" when the day changes.
                    key={`${day}-tracks`}
                    title="Top tracks"
                    kind="track"
                    entries={entry.tracks}
                />
                <RankList
                    key={`${day}-artists`}
                    title="Top artists"
                    kind="artist"
                    entries={entry.artists}
                    artistTracks={entry.artistTracks}
                />
            </div>
        </Card>
    );
}

/** The day's first song, linked to Spotify when it has a track URI (local
 *  files don't). Underlined so it reads as a link mid-sentence. */
function FirstTrack({ name, uri }: { name: string; uri: string }) {
    const href = spotifyUrl(uri);
    if (!href) return <span className="text-ink font-medium">{name}</span>;
    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${name} in Spotify`}
            className="text-ink decoration-line hover:text-accent-ink hover:decoration-accent font-medium underline underline-offset-4 transition-colors"
        >
            {name}
            <ExternalLink
                className="ml-1 inline size-3.5 align-[-2px]"
                aria-hidden
            />
        </a>
    );
}

/** The top PREVIEW rows, with a toggle for the rest of the day's list. */
function RankList({
    title,
    kind,
    entries,
    artistTracks,
}: {
    title: string;
    kind: "artist" | "track";
    entries: ScoredEntry[];
    /** Artist lists only: the songs each artist was played for. */
    artistTracks?: Record<string, string[]>;
}) {
    const [showAll, setShowAll] = useState(false);
    const listId = useId();
    const max = entries[0]?.Count ?? 1;
    const hidden = entries.length - PREVIEW;

    // Artwork is fetched per chunk, and the hidden rows' chunks only mount
    // once expanded, so collapsed cards cost no extra Spotify lookups.
    const chunks = [entries.slice(0, PREVIEW)];
    if (showAll) {
        for (let i = PREVIEW; i < entries.length; i += CHUNK) {
            chunks.push(entries.slice(i, i + CHUNK));
        }
    }

    return (
        <div>
            <h3 className="text-ink-3 mb-1 text-sm font-medium">{title}</h3>
            <ul id={listId} className="flex flex-col">
                {chunks.map((c, i) => (
                    <RankChunk
                        key={i}
                        kind={kind}
                        entries={c}
                        offset={i === 0 ? 0 : PREVIEW + (i - 1) * CHUNK}
                        max={max}
                        artistTracks={artistTracks}
                    />
                ))}
            </ul>
            {hidden > 0 && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 ml-1"
                    aria-expanded={showAll}
                    aria-controls={listId}
                    onClick={() => setShowAll((v) => !v)}
                >
                    {showAll
                        ? "Show less"
                        : `Show all ${fmtNumber(entries.length)}`}
                    <ChevronDown
                        className={cx(
                            "size-4 transition-transform",
                            showAll && "rotate-180"
                        )}
                        aria-hidden
                    />
                </Button>
            )}
        </div>
    );
}

/** A run of rows sharing one artwork request. */
function RankChunk({
    kind,
    entries,
    offset,
    max,
    artistTracks,
}: {
    kind: "artist" | "track";
    entries: ScoredEntry[];
    /** Rank of the first row, minus one. */
    offset: number;
    max: number;
    artistTracks?: Record<string, string[]>;
}) {
    const art = useArtwork(kind === "artist" ? "artists" : "tracks", entries);
    return (
        <>
            {entries.map((e, i) => (
                <RankRow
                    key={`${e.URI}|${e.Name}`}
                    compact
                    rank={offset + i + 1}
                    kind={kind}
                    name={kind === "track" ? e.TrackName || e.Name : e.Name}
                    // Artists get a second line too (their songs that day),
                    // so rows in both columns line up.
                    sub={
                        kind === "track"
                            ? e.ArtistName
                            : artistTracks?.[e.Name]?.join(", ")
                    }
                    count={e.Count}
                    totalMs={e.TotalMs}
                    sortBy="count"
                    max={max}
                    image={art.data?.[i]?.ImageURL}
                    details={{
                        title:
                            kind === "track" ? e.TrackName || e.Name : e.Name,
                        subtitle: kind === "track" ? e.ArtistName : undefined,
                        kind,
                        image: art.data?.[i]?.ImageURL,
                        href: art.data?.[i]?.ItemURL,
                        insights: {
                            artist: e.ArtistName || e.Name,
                            track:
                                kind === "track"
                                    ? e.TrackName || e.Name
                                    : undefined,
                        },
                        stats: [
                            {
                                label: "Rank that day",
                                value: `#${fmtNumber(offset + i + 1)}`,
                            },
                            {
                                label: "Plays that day",
                                value: fmtNumber(e.Count),
                            },
                            {
                                label: "Time that day",
                                value: fmtDuration(e.TotalMs),
                            },
                            ...(kind === "artist" && artistTracks?.[e.Name]
                                ? [
                                      {
                                          label: "Songs that day",
                                          value: fmtNumber(
                                              artistTracks[e.Name].length
                                          ),
                                      },
                                  ]
                                : []),
                        ],
                    }}
                />
            ))}
        </>
    );
}

function YearsSkeleton() {
    return (
        <div className="flex flex-col gap-6">
            {[0, 1].map((i) => (
                <div key={i} className="skeleton h-80 rounded-2xl" />
            ))}
        </div>
    );
}
