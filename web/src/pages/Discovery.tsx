import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowRight, ExternalLink, Search } from "lucide-react";

import { Artwork } from "@/components/Artwork";
import { CloseButton, SelectRow } from "@/components/DetailRow";
import { FocusLink } from "@/components/FocusLink";
import { QueryState } from "@/components/QueryState";
import {
    rowButtonClass,
    sheetActionClass,
    sheetClass,
} from "@/components/sheetStyles";
import { Card } from "@/components/ui";
import { cx } from "@/lib/cx";
import {
    fmtDay,
    fmtDuration,
    fmtMonthDay,
    fmtMonthYear,
    parseDay,
    plural,
} from "@/lib/format";
import {
    useArtistLookup,
    useArtistTracks,
    useArtwork,
    useDiscovery,
} from "@/lib/queries";
import { scopePhrase, useScope } from "@/lib/scope";
import type { ArtistTrack, DiscoveryEntry } from "@/lib/types";
import { spotifyUrl } from "@/lib/spotify";
import { useDebounced } from "@/lib/useDebounced";
import { useIsLarge } from "@/lib/useMediaQuery";

/** The open artist lives in the URL (?artist=Name), so other pages can link
 *  straight to it and Back closes it. Opening pushes a history entry;
 *  closing replaces it, so Back after closing doesn't reopen it. Search-only
 *  navigations keep the scroll position. */
function useOpenArtist() {
    const { artist } = useSearch({ from: "/you/discovery" });
    const navigate = useNavigate();
    const go = (name: string | undefined) =>
        navigate({
            to: "/you/discovery",
            search: (prev) => ({ ...prev, artist: name }),
            replace: !name,
            resetScroll: false,
        });
    return {
        artist,
        open: (name: string) => go(name),
        close: () => go(undefined),
    };
}

export function DiscoveryPage() {
    const disc = useDiscovery();
    const artists = disc.data ?? [];
    const { artist, open, close } = useOpenArtist();
    // Large screens show the artist in the side column; smaller ones, where
    // that column sits below the timeline, use a sheet instead.
    const large = useIsLarge();

    return (
        <div className="flex flex-col gap-6">
            <h1 className="display text-5xl">Discovery</h1>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                <Card>
                    <QueryState
                        isPending={disc.isPending}
                        error={disc.error}
                        isEmpty={!artists.length}
                        skeleton={<div className="skeleton h-96" />}
                    >
                        <Timeline
                            artists={artists}
                            selected={artist}
                            onSelect={open}
                        />
                    </QueryState>
                </Card>
                <div className="order-first lg:sticky lg:top-28 lg:order-none">
                    {artist && large && (
                        <ArtistPanel name={artist} onClose={close} />
                    )}
                    {/* Hidden, not unmounted, so the search survives. */}
                    <div className={cx(artist && large && "hidden")}>
                        <Lookup selected={artist} onSelect={open} />
                    </div>
                </div>
            </div>
            {!large && <ArtistSheet name={artist} onClose={close} />}
        </div>
    );
}

/** Your top artists in the scope, grouped by the year you first played
 *  them (which may be before the scope). The year stays pinned beside its
 *  artists while you scroll; each bar compares an artist's listening in
 *  the scope against the most-played one. */
function Timeline({
    artists,
    selected,
    onSelect,
}: {
    artists: DiscoveryEntry[];
    selected?: string;
    onSelect: (name: string) => void;
}) {
    const { scope, sortBy } = useScope();
    const scopePeriod = scopePhrase(scope);
    const value = (a: DiscoveryEntry) =>
        sortBy === "time" ? a.totalMs : a.count;

    const byDate = [...artists].sort((a, b) =>
        a.firstListen.localeCompare(b.firstListen)
    );
    // One image request for the whole list; results come back in order.
    const art = useArtwork(
        "artists",
        byDate.map((a) => ({
            Name: a.name,
            TrackName: "",
            ArtistName: a.name,
            TotalMs: a.totalMs,
            Count: a.count,
            URI: a.uri,
        }))
    );
    const artOf = new Map(byDate.map((a, i) => [a.name, art.data?.[i]]));
    const top = artists.reduce((m, a) => (value(a) > value(m) ? a : m));
    const max = value(top);

    const years = new Map<string, DiscoveryEntry[]>();
    for (const a of byDate) {
        const y = a.firstListen.slice(0, 4);
        years.set(y, [...(years.get(y) ?? []), a]);
    }

    const first = byDate[0];
    const newest = byDate[byDate.length - 1];
    const monthYear = (d: string) => fmtMonthYear(parseDay(d));

    return (
        <div>
            <header className="mb-6">
                <h2 className="text-lg font-semibold tracking-tight">
                    Your top {artists.length} artists
                    {scopePeriod && (
                        <>
                            {" "}
                            <span className="text-accent">{scopePeriod}</span>
                        </>
                    )}
                    , in the order you found them
                </h2>
                <p className="text-ink-3 mt-1 text-sm">
                    You’ve had {first.name} the longest, since{" "}
                    {monthYear(first.firstListen)}. Newest is {newest.name},
                    from {monthYear(newest.firstListen)}.
                </p>
            </header>

            <div className="flex flex-col">
                {[...years].map(([year, list]) => (
                    <section
                        key={year}
                        aria-label={`Found in ${year}`}
                        className="border-line grid grid-cols-1 gap-x-6 gap-y-2 border-t py-5 first:border-t-0 first:pt-0 sm:grid-cols-[6rem_minmax(0,1fr)]"
                    >
                        <div className="sm:sticky sm:top-28 sm:self-start">
                            <p className="display tnum text-4xl">{year}</p>
                            <p className="text-ink-3 mt-1 text-sm">
                                {plural(list.length, "artist")}
                            </p>
                        </div>
                        <ol className="flex flex-col gap-1">
                            {list.map((a) => (
                                <SelectRow
                                    key={a.name}
                                    className="grid grid-cols-[3rem_auto_1fr_auto] items-center gap-x-3 rounded-lg px-2 py-2 sm:grid-cols-[3.5rem_auto_1fr_auto] sm:gap-x-4"
                                    label={`Show tracks by ${a.name}`}
                                    selected={a.name === selected}
                                    onSelect={() => onSelect(a.name)}
                                >
                                    <span className="tnum text-ink-3 text-sm">
                                        {fmtMonthDay(parseDay(a.firstListen))}
                                    </span>
                                    <Artwork
                                        src={artOf.get(a.name)?.ImageURL}
                                        kind="artist"
                                        className="size-10"
                                    />
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold">
                                            {a.name}
                                        </p>
                                        {a.firstTrack && (
                                            <p className="text-ink-3 truncate text-xs">
                                                {a.firstTrack}
                                            </p>
                                        )}
                                        <div
                                            className="bg-raised mt-2 h-1 overflow-hidden rounded-full"
                                            aria-hidden
                                        >
                                            <div
                                                className={cx(
                                                    "h-full rounded-full",
                                                    a === top
                                                        ? "bg-accent"
                                                        : "bg-axis"
                                                )}
                                                style={{
                                                    width: `${Math.max(2, (value(a) / (max || 1)) * 100)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="tnum text-sm font-semibold">
                                            {sortBy === "time"
                                                ? fmtDuration(a.totalMs)
                                                : plural(a.count, "play")}
                                        </p>
                                        <p className="tnum text-ink-3 text-xs">
                                            {sortBy === "time"
                                                ? plural(a.count, "play")
                                                : fmtDuration(a.totalMs)}
                                        </p>
                                    </div>
                                </SelectRow>
                            ))}
                        </ol>
                    </section>
                ))}
            </div>
        </div>
    );
}

function Lookup({
    selected,
    onSelect,
}: {
    selected?: string;
    onSelect: (name: string) => void;
}) {
    const { sortBy } = useScope();
    const [query, setQuery] = useState("");
    const q = useDebounced(query.trim());
    const res = useArtistLookup(q, sortBy);
    const list = res.data ?? [];
    // The image endpoint takes summary-shaped entries keyed by URI.
    const art = useArtwork(
        "artists",
        list.map((a) => ({
            Name: a.name,
            TrackName: "",
            ArtistName: a.name,
            TotalMs: a.totalMs,
            Count: a.count,
            URI: a.uri,
        }))
    );

    return (
        <Card>
            <h2 className="text-lg font-semibold tracking-tight">
                When did I find…
            </h2>
            <p className="text-ink-3 mt-1 text-sm">
                Any artist, across your whole history.
            </p>
            <div className="relative mt-4">
                <Search
                    className="text-ink-3 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
                    aria-hidden
                />
                <input
                    type="search"
                    enterKeyHint="search"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Artist name"
                    aria-label="Search artists"
                    className="bg-page text-ink ring-line placeholder:text-ink-3 focus:ring-accent h-11 w-full rounded-lg pr-4 pl-10 ring-1 outline-none focus:ring-2"
                />
            </div>
            {q.length >= 2 && (
                <div className="mt-4">
                    <QueryState
                        isPending={res.isPending}
                        error={res.error}
                        isEmpty={!list.length}
                        emptyText={`No artists matching “${q}”.`}
                        skeleton={<div className="skeleton h-24" />}
                    >
                        <ul className="divide-line -mx-2 flex flex-col divide-y">
                            {list.map((a, i) => (
                                <SelectRow
                                    key={a.name}
                                    className="flex items-center gap-3 rounded-lg px-2 py-3 sm:gap-4"
                                    label={`Show tracks by ${a.name}`}
                                    selected={a.name === selected}
                                    onSelect={() => onSelect(a.name)}
                                >
                                    <Artwork
                                        src={art.data?.[i]?.ImageURL}
                                        kind="artist"
                                        className="size-12 shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-semibold">
                                            {a.name}
                                        </p>
                                        <p className="text-ink-2 truncate text-sm">
                                            First heard{" "}
                                            {fmtDay(parseDay(a.firstListen))}
                                        </p>
                                        {a.firstTrack && (
                                            <p className="text-ink-3 truncate text-xs">
                                                {a.firstTrack}
                                            </p>
                                        )}
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <p className="tnum text-sm font-semibold">
                                            {plural(a.count, "play")}
                                        </p>
                                        <p className="tnum text-ink-3 text-xs">
                                            {fmtDuration(a.totalMs)}
                                        </p>
                                    </div>
                                </SelectRow>
                            ))}
                        </ul>
                    </QueryState>
                </div>
            )}
        </Card>
    );
}

/** The side column's version: a card that scrolls on its own so it fits
 *  beside the timeline. Card's look without its padding, which ArtistDetail
 *  brings itself so its header can stick edge to edge. */
function ArtistPanel({ name, onClose }: { name: string; onClose: () => void }) {
    return (
        <section className="bg-surface ring-line max-h-[calc(100dvh-8.5rem)] overflow-y-auto rounded-2xl ring-1">
            <ArtistDetail name={name} onClose={onClose} />
        </section>
    );
}

/** The phone and tablet version: the same content in a sheet. The URL
 *  decides whether it's open, so this shows or hides the popover to match,
 *  and clears the URL when the browser closes it (Esc, tap outside). */
function ArtistSheet({
    name,
    onClose,
}: {
    name: string | undefined;
    onClose: () => void;
}) {
    const ref = useRef<HTMLDivElement>(null);
    // Keep showing the last artist while the sheet slides away.
    const [last, setLast] = useState(name);
    if (name && name !== last) setLast(name);
    const shown = name ?? last;

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const isOpen = el.matches(":popover-open");
        if (name && !isOpen) el.showPopover();
        if (!name && isOpen) el.hidePopover();

        const onToggle = (e: Event) => {
            if ((e as ToggleEvent).newState === "closed" && name) onClose();
        };
        el.addEventListener("toggle", onToggle);
        return () => el.removeEventListener("toggle", onToggle);
    }, [name, onClose]);

    return (
        <div
            ref={ref}
            popover="auto"
            role="dialog"
            aria-label={shown ? `Tracks by ${shown}` : undefined}
            className={cx(sheetClass, "sm:max-w-md")}
        >
            {shown && <ArtistDetail name={shown} onClose={onClose} />}
        </div>
    );
}

/** Every track by one artist, in the order you found them. The header
 *  sticks to the top of whatever scrolls it (the panel or the sheet), with
 *  a solid background so tracks slide under it. */
function ArtistDetail({
    name,
    onClose,
}: {
    name: string;
    onClose: () => void;
}) {
    const res = useArtistTracks(name);
    const tracks = res.data ?? [];
    const first = tracks[0];
    const plays = tracks.reduce((n, t) => n + t.count, 0);
    const ms = tracks.reduce((n, t) => n + t.totalMs, 0);
    // The image endpoint finds an artist's picture through one of their
    // tracks.
    const art = useArtwork(
        "artists",
        first
            ? [
                  {
                      Name: name,
                      TrackName: "",
                      ArtistName: name,
                      TotalMs: ms,
                      Count: plays,
                      URI: first.uri,
                  },
              ]
            : []
    );
    const meta = art.data?.[0];

    return (
        <div>
            <div className="bg-surface border-line sticky top-0 z-10 flex items-start gap-3 border-b p-5">
                <Artwork
                    src={meta?.ImageURL}
                    kind="artist"
                    className="size-16"
                />
                <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold tracking-tight break-words">
                        {name}
                    </h2>
                    {first && (
                        <p className="text-ink-2 text-sm">
                            First heard {fmtDay(parseDay(first.firstListen))}{" "}
                            with {first.trackName}
                        </p>
                    )}
                    <FocusLink
                        artist={name}
                        className="text-accent-ink mt-1 inline-flex items-center gap-1 text-sm font-semibold hover:underline"
                    >
                        View full insights
                        <ArrowRight className="size-3.5" aria-hidden />
                    </FocusLink>
                </div>
                <CloseButton onClick={onClose} />
            </div>
            <div className="px-5 pt-4 pb-5">
                <QueryState
                    isPending={res.isPending}
                    error={res.error}
                    isEmpty={!tracks.length}
                    emptyText={`No plays by ${name} in your history.`}
                    skeleton={<div className="skeleton h-48" />}
                >
                    <p className="text-ink-3 text-sm">
                        {plural(tracks.length, "track")} ·{" "}
                        {plural(plays, "play")} · {fmtDuration(ms)}, in the
                        order you found them
                    </p>
                    <ol className="divide-line -mx-2 mt-2 divide-y">
                        {tracks.map((t) => (
                            <li key={t.trackName}>
                                <TrackRow track={t} />
                            </li>
                        ))}
                    </ol>
                    {meta?.ItemURL && (
                        <a
                            href={meta.ItemURL}
                            target="_blank"
                            rel="noreferrer"
                            className={sheetActionClass}
                        >
                            Open in Spotify
                            <ExternalLink className="size-4" aria-hidden />
                        </a>
                    )}
                </QueryState>
            </div>
        </div>
    );
}

/** One track in the artist list. With a Spotify link the whole row opens
 *  it, and the icon in the gap says so: faint until hover on desktop, and
 *  always visible so it reads on touch screens too. */
function TrackRow({ track: t }: { track: ArtistTrack }) {
    const href = spotifyUrl(t.uri);
    const content = (
        <>
            <span className="tnum text-ink-3 w-24 shrink-0 text-xs">
                {fmtDay(parseDay(t.firstListen))}
            </span>
            <span className="grid w-4 shrink-0 place-items-center">
                {href && (
                    <ExternalLink
                        className="text-ink-3 group-hover:text-accent-ink size-3.5 opacity-50 transition group-hover:opacity-100"
                        aria-hidden
                    />
                )}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">
                {t.trackName}
            </span>
            <span className="tnum text-ink-3 shrink-0 text-xs">
                {plural(t.count, "play")}
            </span>
        </>
    );
    const row = "flex items-center gap-2 rounded-lg px-2 py-2 text-sm";

    if (!href) return <div className={row}>{content}</div>;
    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${t.trackName} in Spotify`}
            className={cx("group", rowButtonClass, row)}
        >
            {content}
        </a>
    );
}
