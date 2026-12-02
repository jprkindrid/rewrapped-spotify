import { useState } from "react";
import { Search } from "lucide-react";

import { Artwork } from "@/components/Artwork";
import { DetailRow, type Details } from "@/components/DetailRow";
import { QueryState } from "@/components/QueryState";
import { Card } from "@/components/ui";
import { cx } from "@/lib/cx";
import {
    fmtDay,
    fmtDuration,
    fmtMonthDay,
    fmtMonthYear,
    fmtNumber,
    parseDay,
    plural,
} from "@/lib/format";
import { useArtistLookup, useArtwork, useDiscovery } from "@/lib/queries";
import { scopePhrase, useScope } from "@/lib/scope";
import type { DiscoveryEntry } from "@/lib/types";
import { useDebounced } from "@/lib/useDebounced";

export function DiscoveryPage() {
    const disc = useDiscovery();
    const artists = disc.data ?? [];

    return (
        <div className="flex flex-col gap-6">
            <h1 className="display text-5xl">Discovery</h1>

            <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
                <Card>
                    <QueryState
                        isPending={disc.isPending}
                        error={disc.error}
                        isEmpty={!artists.length}
                        skeleton={<div className="skeleton h-96" />}
                    >
                        <Timeline artists={artists} />
                    </QueryState>
                </Card>
                <div className="lg:sticky lg:top-28">
                    <Lookup />
                </div>
            </div>
        </div>
    );
}

/** Your top artists, grouped by the year you first played them. The year
 *  stays pinned beside its artists while you scroll; each bar compares
 *  how much an artist stuck against your most-played one. */
function Timeline({ artists }: { artists: DiscoveryEntry[] }) {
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
                        className="border-line grid gap-x-6 gap-y-2 border-t py-5 first:border-t-0 first:pt-0 sm:grid-cols-[6rem_1fr]"
                    >
                        <div className="sm:sticky sm:top-28 sm:self-start">
                            <p className="display tnum text-4xl">{year}</p>
                            <p className="text-ink-3 mt-1 text-sm">
                                {plural(list.length, "artist")}
                            </p>
                        </div>
                        <ol className="flex flex-col gap-1">
                            {list.map((a) => (
                                <DetailRow
                                    key={a.name}
                                    className="grid grid-cols-[3rem_auto_1fr_auto] items-center gap-x-3 rounded-lg px-2 py-2 transition-colors sm:grid-cols-[3.5rem_auto_1fr_auto] sm:gap-x-4"
                                    details={artistDetails(
                                        a,
                                        artOf.get(a.name)
                                    )}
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
                                                : `${fmtNumber(a.count)} plays`}
                                        </p>
                                        <p className="tnum text-ink-3 text-xs">
                                            {sortBy === "time"
                                                ? `${fmtNumber(a.count)} plays`
                                                : fmtDuration(a.totalMs)}
                                        </p>
                                    </div>
                                </DetailRow>
                            ))}
                        </ol>
                    </section>
                ))}
            </div>
        </div>
    );
}

function Lookup() {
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
                        <ul className="divide-line flex flex-col divide-y">
                            {list.map((a, i) => (
                                <DetailRow
                                    key={a.name}
                                    className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 sm:gap-4"
                                    details={artistDetails(a, art.data?.[i])}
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
                                            {fmtNumber(a.count)} plays
                                        </p>
                                        <p className="tnum text-ink-3 text-xs">
                                            {fmtDuration(a.totalMs)}
                                        </p>
                                    </div>
                                </DetailRow>
                            ))}
                        </ul>
                    </QueryState>
                </div>
            )}
        </Card>
    );
}

/** What the phone popover shows for one artist in either list. */
function artistDetails(
    a: {
        name: string;
        firstListen: string;
        firstTrack?: string;
        count: number;
        totalMs: number;
    },
    art?: { ImageURL: string; ItemURL: string }
): Details {
    return {
        title: a.name,
        kind: "artist",
        image: art?.ImageURL,
        href: art?.ItemURL,
        stats: [
            { label: "First heard", value: fmtDay(parseDay(a.firstListen)) },
            ...(a.firstTrack
                ? [{ label: "First track", value: a.firstTrack }]
                : []),
            { label: "Plays", value: fmtNumber(a.count) },
            { label: "Time listened", value: fmtDuration(a.totalMs) },
        ],
    };
}
