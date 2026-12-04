import { ExternalLink } from "lucide-react";
import { Artwork } from "@/components/Artwork";
import { FocusLink } from "@/components/FocusLink";
import { plural } from "@/lib/format";
import { useArtwork } from "@/api/queries";
import { scopeLabel, useScope } from "@/state/scope";
import type { FocusResponse, ScoredEntry } from "@/api/types";
import { type Target } from "./shared";

/* -------------------------------------------------------------- header -- */

export function Header({ target, f }: { target: Target; f?: FocusResponse }) {
    const { scope } = useScope();
    const { artist, track, album } = target;
    const kind = track ? "track" : album ? "album" : "artist";
    // Track and album art both come from a track lookup (an album's cover is
    // its tracks' art); an artist's picture is found through a track too.
    const entry: ScoredEntry[] = f
        ? [
              {
                  Name: track ? `${track} - ${artist}` : (album ?? artist),
                  TrackName: track ?? "",
                  ArtistName: artist,
                  TotalMs: f.allTime.totalMs,
                  Count: f.allTime.plays,
                  URI: f.uri,
              },
          ]
        : [];
    const art = useArtwork(kind === "artist" ? "artists" : "tracks", entry);
    const meta = art.data?.[0];
    const href = kind === "album" ? meta?.AlbumURL : meta?.ItemURL;
    // A compilation can credit dozens; name a few and count the rest.
    const credits =
        kind === "album"
            ? (f?.albumArtists ?? [artist])
            : track
              ? [artist]
              : [];
    const shown = credits.slice(0, 4);
    const label = { artist: "Artist", track: "Track", album: "Album" }[kind];

    return (
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end">
            <Artwork
                src={meta?.ImageURL}
                kind={kind === "artist" ? "artist" : "track"}
                className="size-28 sm:size-36"
            />
            <div className="min-w-0 flex-1">
                <p className="text-ink-3 text-sm">
                    {label} · {scopeLabel(scope)}
                </p>
                <h1 className="display mt-2 text-4xl break-words sm:text-5xl">
                    {track ?? album ?? artist}
                </h1>
                {shown.length > 0 && (
                    <p className="text-ink-2 mt-2">
                        by{" "}
                        {shown.map((a, i) => (
                            <span key={a}>
                                {i > 0 &&
                                    (i === shown.length - 1 &&
                                    credits.length <= 4
                                        ? " and "
                                        : ", ")}
                                <FocusLink
                                    artist={a}
                                    className="text-ink font-semibold underline-offset-2 hover:underline"
                                >
                                    {a}
                                </FocusLink>
                            </span>
                        ))}
                        {credits.length > 4 &&
                            ` and ${plural(credits.length - 4, "other")}`}
                    </p>
                )}
            </div>
            {href && (
                <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-raised hover:text-accent-ink inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg px-4 text-sm font-semibold sm:self-end"
                >
                    Open in Spotify
                    <ExternalLink className="size-4" aria-hidden />
                </a>
            )}
        </header>
    );
}
