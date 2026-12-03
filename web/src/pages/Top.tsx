import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowRight, Search, X } from "lucide-react";

import { QueryState } from "@/components/QueryState";
import { Artwork } from "@/components/Artwork";
import { DetailRow } from "@/components/DetailRow";
import { RankRow, RankRowSkeleton } from "@/components/RankRow";
import { sheetActionClass } from "@/components/sheetStyles";
import { Button, Card, Segmented, Spinner } from "@/components/ui";
import { fmtDay, fmtDuration, fmtNumber, parseDay, plural } from "@/lib/format";
import { useArtwork, useRankedSearch, useTopList } from "@/lib/queries";
import { scopeLabel, useScope, type ScopeSearch } from "@/lib/scope";
import type { Entity, ScoredEntry, SortBy } from "@/lib/types";
import { useDebounced } from "@/lib/useDebounced";

export function TopPage() {
    const { tab = "artists" } = useSearch({ from: "/you/top" });
    const navigate = useNavigate();
    const { scope } = useScope();
    const [query, setQuery] = useState("");
    const q = useDebounced(query.trim());
    const searching = q.length >= 2;

    return (
        <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div className="min-w-0">
                    <p className="text-ink-3 text-sm">{scopeLabel(scope)}</p>
                    <h1 className="display mt-2 text-5xl">Your top {tab}</h1>
                </div>
                <Segmented
                    className="justify-self-center sm:justify-self-auto"
                    label="Show"
                    value={tab}
                    onChange={(t) =>
                        navigate({
                            to: "/you/top",
                            resetScroll: false,
                            search: (prev) => ({
                                ...prev,
                                tab: t === "artists" ? undefined : t,
                            }),
                        })
                    }
                    options={[
                        { value: "artists", label: "Artists" },
                        { value: "tracks", label: "Tracks" },
                    ]}
                />
            </div>

            <div className="relative">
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
                    placeholder={`Find any ${tab === "artists" ? "artist" : "track"} and see where it ranks`}
                    aria-label={`Search ${tab}`}
                    className="bg-surface text-ink ring-line placeholder:text-ink-3 focus:ring-accent h-12 w-full rounded-lg pr-12 pl-11 ring-1 outline-none focus:ring-2 [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                    <button
                        type="button"
                        onClick={() => setQuery("")}
                        className="text-ink-3 hover:bg-raised hover:text-ink absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-md sm:right-3 sm:size-7"
                        aria-label="Clear search"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                )}
            </div>

            <Card className="p-2 sm:p-3">
                {searching ? (
                    <SearchResults key={tab} query={q} entity={tab} />
                ) : (
                    <RankedList key={tab} entity={tab} />
                )}
            </Card>
        </div>
    );
}

function RankedList({ entity }: { entity: Entity }) {
    const { sortBy } = useScope();
    const list = useTopList(entity, 25);
    const sentinel = useRef<HTMLDivElement>(null);
    const pages = list.data?.pages ?? [];
    const first = pages[0]?.items[0];
    const max = first ? (sortBy === "time" ? first.TotalMs : first.Count) : 1;
    const total = pages[0]?.total ?? 0;

    // Load the next page when the bottom of the list scrolls into view.
    const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
    useEffect(() => {
        const el = sentinel.current;
        if (!el || !hasNextPage) return;
        const io = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting && !isFetchingNextPage) fetchNextPage();
            },
            { rootMargin: "400px" }
        );
        io.observe(el);
        return () => io.disconnect();
    }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

    return (
        <QueryState
            isPending={list.isPending}
            error={list.error}
            isEmpty={total === 0}
            skeleton={<RankRowSkeleton n={8} />}
        >
            <p className="text-ink-3 px-3 pt-2 pb-3 text-sm">
                {fmtNumber(total)} {entity}, ranked by{" "}
                {sortBy === "time" ? "time listened" : "plays"}
            </p>
            <ul className="flex flex-col">
                {pages.map((p) => (
                    <Page
                        key={p.offset}
                        entity={entity}
                        items={p.items}
                        offset={p.offset}
                        max={max}
                        sortBy={sortBy}
                    />
                ))}
            </ul>
            <div ref={sentinel} className="flex justify-center py-4">
                {isFetchingNextPage ? (
                    <Spinner label="Loading more" />
                ) : hasNextPage ? (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => fetchNextPage()}
                    >
                        Load more
                    </Button>
                ) : total > 25 ? (
                    <span className="text-ink-3 text-xs">
                        That’s everything.
                    </span>
                ) : null}
            </div>
        </QueryState>
    );
}

/** One page of 25: artwork is requested per page, so earlier pages never refetch. */
function Page({
    entity,
    items,
    offset,
    max,
    sortBy,
}: {
    entity: Entity;
    items: ScoredEntry[];
    offset: number;
    max: number;
    sortBy: SortBy;
}) {
    const art = useArtwork(entity, items);
    return items.map((e, i) => (
        <RankRow
            details={{
                title: entity === "tracks" ? e.TrackName || e.Name : e.Name,
                subtitle: entity === "tracks" ? e.ArtistName : undefined,
                kind: entity === "artists" ? "artist" : "track",
                image: art.data?.[i]?.ImageURL,
                href: art.data?.[i]?.ItemURL,
                action: (
                    <DiscoveryLink
                        artist={e.ArtistName || e.Name}
                        isArtist={entity === "artists"}
                    />
                ),
                insights: {
                    artist: e.ArtistName || e.Name,
                    track: entity === "tracks" ? e.TrackName : undefined,
                },
                stats: [
                    {
                        label: "Rank in range",
                        value: `#${fmtNumber(offset + i + 1)}`,
                    },
                    { label: "Plays in range", value: fmtNumber(e.Count) },
                    { label: "Time in range", value: fmtDuration(e.TotalMs) },
                    ...(e.FirstListen
                        ? [
                              {
                                  label: "First played",
                                  value: fmtDay(parseDay(e.FirstListen)),
                              },
                          ]
                        : []),
                    ...(e.FirstTrack
                        ? [{ label: "First track", value: e.FirstTrack }]
                        : []),
                ],
            }}
            key={e.URI + e.Name}
            rank={offset + i + 1}
            kind={entity === "artists" ? "artist" : "track"}
            name={entity === "tracks" ? e.TrackName || e.Name : e.Name}
            sub={entity === "tracks" ? e.ArtistName : undefined}
            count={e.Count}
            totalMs={e.TotalMs}
            sortBy={sortBy}
            max={max}
            image={art.data?.[i]?.ImageURL}
            href={art.data?.[i]?.ItemURL}
        />
    ));
}

/** Artists: one list. Tracks: two lists from two searches sent at once,
 *  songs whose title matches and songs by artists whose name matches, so
 *  it's clear why each one is there and title hits are never buried. */
function SearchResults({ query, entity }: { query: string; entity: Entity }) {
    if (entity === "artists")
        return <ResultSection query={query} entity={entity} match="title" />;
    return (
        <div className="flex flex-col gap-8">
            <ResultSection
                query={query}
                entity={entity}
                match="title"
                heading={`Titles with “${query}”`}
            />
            <ResultSection
                query={query}
                entity={entity}
                match="artist"
                heading={`By artists matching “${query}”`}
            />
        </div>
    );
}

function ResultSection({
    query,
    entity,
    match,
    heading,
}: {
    query: string;
    entity: Entity;
    match: "title" | "artist";
    heading?: string;
}) {
    const results = useRankedSearch(query, entity, match);
    const list = results.data ?? [];
    // Same image lookup as the ranked list: it takes summary-shaped entries
    // and finds the picture through each one's track URI.
    const art = useArtwork(
        entity,
        list.map((r) => ({
            Name: r.name,
            TrackName: r.trackName ?? "",
            ArtistName: r.artistName ?? r.name,
            TotalMs: r.totalMs,
            Count: r.count,
            URI: r.uri,
        }))
    );
    return (
        <section aria-label={heading}>
            {heading && (
                <h2 className="text-ink-2 mb-2 px-3 text-sm font-semibold">
                    {heading}
                    {list.length > 0 && (
                        <span className="tnum text-ink-3 ml-2 font-normal">
                            {list.length === 25 ? "25+" : list.length}
                        </span>
                    )}
                </h2>
            )}
            <QueryState
                isPending={results.isPending}
                error={results.error}
                isEmpty={list.length === 0}
                emptyText={
                    entity === "artists"
                        ? `No artists matching “${query}”.`
                        : match === "artist"
                          ? `No songs by an artist matching “${query}”.`
                          : `No song titles with “${query}”.`
                }
                skeleton={<RankRowSkeleton n={4} />}
            >
                <ul className="divide-line flex flex-col divide-y">
                    {list.map((r, i) => (
                        <DetailRow
                            key={r.uri + r.name + r.artistName}
                            className="flex items-center gap-3 rounded-lg px-2 py-3 sm:gap-4 sm:px-3"
                            details={{
                                title:
                                    r.entity === "track"
                                        ? r.trackName || r.name
                                        : r.name,
                                subtitle:
                                    r.entity === "track"
                                        ? r.artistName
                                        : undefined,
                                kind: entity === "artists" ? "artist" : "track",
                                image: art.data?.[i]?.ImageURL,
                                href: art.data?.[i]?.ItemURL,
                                action: (
                                    <DiscoveryLink
                                        artist={
                                            r.entity === "track"
                                                ? r.artistName
                                                : r.name
                                        }
                                        isArtist={r.entity === "artist"}
                                    />
                                ),
                                insights: {
                                    artist:
                                        r.entity === "track"
                                            ? r.artistName
                                            : r.name,
                                    track:
                                        r.entity === "track"
                                            ? r.trackName || r.name
                                            : undefined,
                                },
                                stats: [
                                    {
                                        label: "Rank in range",
                                        value:
                                            r.rangeRank > 0
                                                ? `#${fmtNumber(r.rangeRank)}`
                                                : "Not in range",
                                    },
                                    {
                                        label: "Plays in range",
                                        value: fmtNumber(r.rangeCount),
                                    },
                                    {
                                        label: "Time in range",
                                        value: fmtDuration(r.rangeTotalMs),
                                    },
                                    {
                                        label: "Plays all time",
                                        value: fmtNumber(r.count),
                                    },
                                    {
                                        label: "First played",
                                        value: fmtDay(parseDay(r.firstListen)),
                                    },
                                    ...(r.firstTrack
                                        ? [
                                              {
                                                  label: "First track",
                                                  value: r.firstTrack,
                                              },
                                          ]
                                        : []),
                                ],
                            }}
                        >
                            <span className="w-11 shrink-0 text-right sm:w-16 sm:text-center">
                                {r.rangeRank > 0 ? (
                                    <span className="tnum text-base font-bold sm:text-xl">
                                        #{fmtNumber(r.rangeRank)}
                                    </span>
                                ) : (
                                    <span className="text-ink-3 block text-xs leading-tight">
                                        not in range
                                    </span>
                                )}
                            </span>
                            <Artwork
                                src={art.data?.[i]?.ImageURL}
                                kind={entity === "artists" ? "artist" : "track"}
                                className="size-12 shrink-0 sm:size-14"
                            />
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold">
                                    {r.entity === "track"
                                        ? r.trackName || r.name
                                        : r.name}
                                </p>
                                {r.entity === "track" && r.artistName && (
                                    <p className="text-ink-2 truncate text-sm">
                                        {r.artistName}
                                    </p>
                                )}
                                {/* Phones: stats sit under the name so the
                                    title gets the row's width. */}
                                <p className="tnum text-ink-2 mt-0.5 truncate text-xs sm:hidden">
                                    <span className="font-semibold">
                                        {plural(r.rangeCount, "play")}
                                    </span>
                                    {" · "}
                                    {fmtDuration(r.rangeTotalMs)} in range
                                </p>
                            </div>
                            <div className="hidden shrink-0 text-right sm:block">
                                <p className="tnum text-sm font-semibold">
                                    {plural(r.rangeCount, "play")}
                                </p>
                                <p className="tnum text-ink-3 text-xs">
                                    {fmtDuration(r.rangeTotalMs)} in range
                                </p>
                            </div>
                        </DetailRow>
                    ))}
                </ul>
            </QueryState>
        </section>
    );
}

/** From a popover to the artist's full track history in Discovery. Keeps
 *  the scope (from/to/by) so the timeline there matches, but not Top's own
 *  ?tab. */
function DiscoveryLink({
    artist,
    isArtist,
}: {
    artist?: string;
    isArtist: boolean;
}) {
    if (!artist) return null;
    return (
        <Link
            to="/you/discovery"
            search={(prev: ScopeSearch) => ({
                from: prev.from,
                to: prev.to,
                by: prev.by,
                artist,
            })}
            className={sheetActionClass}
        >
            {isArtist ? "See all their tracks" : `More by ${artist}`}
            <ArrowRight className="size-4" aria-hidden />
        </Link>
    );
}
