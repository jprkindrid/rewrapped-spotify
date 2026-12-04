import { useEffect, useRef } from "react";
import { QueryState } from "@/components/QueryState";
import { RankRow, RankRowSkeleton } from "@/components/RankRow";
import { Button, Spinner } from "@/components/ui";
import { fmtDay, fmtDuration, fmtNumber, parseDay } from "@/lib/format";
import { useArtwork, useTopList } from "@/api/queries";
import { useScope } from "@/state/scope";
import type { Entity, ScoredEntry, SortBy } from "@/api/types";
import { DiscoveryLink } from "./DiscoveryLink";

export function RankedList({ entity }: { entity: Entity }) {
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
