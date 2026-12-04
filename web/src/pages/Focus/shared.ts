import type { FocusResponse } from "@/api/types";

export const pct = (x: number) =>
    x >= 0.1 || x === 0
        ? `${Math.round(x * 100)}%`
        : `${(x * 100).toFixed(1)}%`;

/** What the page is about: an artist, or one of their tracks or albums.
 *  For albums, artist is the anchor the album was opened from. */
export interface Target {
    artist: string;
    track?: string;
    album?: string;
}

export const PLURAL = {
    artist: "artists",
    track: "tracks",
    album: "albums",
} as const;

/** "them" for an artist, "it" for a track or album. */
export const pronoun = (f: FocusResponse) =>
    f.kind === "artist" ? "them" : "it";
