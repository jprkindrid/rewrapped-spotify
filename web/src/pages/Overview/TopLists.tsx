import { Link } from "@tanstack/react-router";
import { Artwork } from "@/components/Artwork";
import { DetailRow, type Details } from "@/components/DetailRow";
import { RankRow } from "@/components/RankRow";
import { Card } from "@/components/ui";
import { fmtDuration, fmtNumber, plural } from "@/lib/format";
import { useArtwork } from "@/api/queries";
import { useScope } from "@/state/scope";
import type { MetaInfo, ScoredEntry } from "@/api/types";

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

export function TopArtists({ entries }: { entries: ScoredEntry[] }) {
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

export function TopTracks({ entries }: { entries: ScoredEntry[] }) {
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
