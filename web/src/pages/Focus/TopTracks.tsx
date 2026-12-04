import { RankRow } from "@/components/RankRow";
import { Card } from "@/components/ui";
import { fmtDuration, fmtNumber } from "@/lib/format";
import { useArtwork } from "@/api/queries";
import { useScope } from "@/state/scope";
import type { FocusResponse } from "@/api/types";
import { pct } from "./shared";

/* -------------------------------------------------------- artist lists -- */

export function TopTracks({ f }: { f: FocusResponse }) {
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
                        sub={
                            (f.albumArtists?.length ?? 0) > 1
                                ? t.ArtistName
                                : undefined
                        }
                        count={t.Count}
                        totalMs={t.TotalMs}
                        sortBy={sortBy}
                        max={max}
                        image={art.data?.[i]?.ImageURL}
                        details={{
                            title: t.TrackName,
                            subtitle: t.ArtistName,
                            kind: "track",
                            image: art.data?.[i]?.ImageURL,
                            href: art.data?.[i]?.ItemURL,
                            insights: {
                                artist: t.ArtistName,
                                track: t.TrackName,
                            },
                            stats: [
                                { label: "Plays", value: fmtNumber(t.Count) },
                                {
                                    label: "Time",
                                    value: fmtDuration(t.TotalMs),
                                },
                                {
                                    label: `Of your ${f.album ?? f.artist} plays`,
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
