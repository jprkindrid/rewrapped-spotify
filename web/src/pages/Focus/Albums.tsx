import { Artwork } from "@/components/Artwork";
import { DetailRow } from "@/components/DetailRow";
import { Card } from "@/components/ui";
import { cx } from "@/lib/cx";
import { fmtDuration, fmtNumber, plural } from "@/lib/format";
import { useArtwork } from "@/api/queries";
import type { FocusResponse } from "@/api/types";
import { pct } from "./shared";

export function Albums({ f }: { f: FocusResponse }) {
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
            <ul className="-mx-2 flex flex-col gap-1">
                {albums.map((a, i) => (
                    <DetailRow
                        key={a.name}
                        className="flex items-center gap-3 rounded-lg px-2 py-1.5"
                        details={{
                            title: a.name || "Unknown album",
                            subtitle: f.artist,
                            kind: "track",
                            image: art.data?.[i]?.ImageURL,
                            href: art.data?.[i]?.AlbumURL,
                            stats: [
                                { label: "Plays", value: fmtNumber(a.plays) },
                                {
                                    label: "Time",
                                    value: fmtDuration(a.totalMs),
                                },
                                {
                                    label: `Of your ${f.artist} plays`,
                                    value: pct(
                                        f.range.plays
                                            ? a.plays / f.range.plays
                                            : 0
                                    ),
                                },
                            ],
                            insights: a.name
                                ? { artist: f.artist, album: a.name }
                                : undefined,
                        }}
                    >
                        <AlbumRow
                            name={a.name}
                            plays={a.plays}
                            width={Math.max(2, (a.plays / max) * 100)}
                            top={i === 0}
                            image={art.data?.[i]?.ImageURL}
                        />
                    </DetailRow>
                ))}
            </ul>
        </Card>
    );
}

/** One album's row content: cover, name, plays and a bar against the top
 *  album. It sits inside a DetailRow button, so it holds no links. */
function AlbumRow({
    name,
    plays,
    width,
    top,
    image,
}: {
    name: string;
    plays: number;
    /** Bar width, in percent. */
    width: number;
    top: boolean;
    image?: string;
}) {
    return (
        <>
            <Artwork src={image} kind="track" className="size-11 shrink-0" />
            <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium">
                        {name || "Unknown album"}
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
}
