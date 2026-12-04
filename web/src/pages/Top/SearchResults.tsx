import { QueryState } from "@/components/QueryState";
import { Artwork } from "@/components/Artwork";
import { DetailRow } from "@/components/DetailRow";
import { RankRowSkeleton } from "@/components/RankRow";
import { fmtDay, fmtDuration, fmtNumber, parseDay, plural } from "@/lib/format";
import { useArtwork, useRankedSearch } from "@/api/queries";
import type { Entity } from "@/api/types";
import { DiscoveryLink } from "./DiscoveryLink";

/** Artists: one list. Tracks: two lists from two searches sent at once,
 *  songs whose title matches and songs by artists whose name matches, so
 *  it's clear why each one is there and title hits are never buried. */
export function SearchResults({
    query,
    entity,
}: {
    query: string;
    entity: Entity;
}) {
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
