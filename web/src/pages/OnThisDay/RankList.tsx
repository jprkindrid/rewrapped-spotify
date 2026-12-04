import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { RankRow } from "@/components/RankRow";
import { Button } from "@/components/ui";
import { cx } from "@/lib/cx";
import { fmtDuration, fmtNumber } from "@/lib/format";
import { useArtwork } from "@/api/queries";
import type { ScoredEntry } from "@/api/types";
import { PREVIEW } from "./shared";

/** Rows per artwork request once expanded, as on the Top page. */
const CHUNK = 25;

/** The top PREVIEW rows, with a toggle for the rest of the day's list. */
export function RankList({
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
